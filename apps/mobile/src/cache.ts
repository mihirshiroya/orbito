import type { Folder, Note } from './api'
// One cache per signed-in session. Never serialize note bodies or task data.
export type Snapshot<T> = { value: T; at: number }
export class SessionCache {
  checkIn: { session: number | string; time: number } = { session: 0, time: 0 }
  private rows = new Map<string, Snapshot<unknown>>()
  private versions = new Map<string, number>()
  private revision = 0
  private observers = new Map<string, Set<() => void>>()
  private writes = new Map<string, number>()
  // Bound read-after-write protection to one suspected 60s cache window plus one stream interval.
  private fences = new Map<
    string,
    { until: number; merge: (value: unknown) => unknown }[]
  >()
  // Folder summaries and Markdown documents come from separate database queries.
  // The summary can already be current while the document is still cached.
  private noteWrites = new Map<string, { until: number; folder?: Folder }>()
  private recentNotes() {
    for (const [id, entry] of this.noteWrites)
      if (entry.until <= Date.now()) this.noteWrites.delete(id)
    return this.noteWrites
  }
  recentlySaved(key: string) {
    return (
      key.startsWith('folder:') &&
      !!this.recentNotes().get(key.slice(7))?.folder
    )
  }
  private mergeFolders(incoming: Folder[]) {
    const updates = this.recentNotes()
    if (!updates.size) return incoming
    const rows = new Map(incoming.map((f) => [f.id, f]))
    for (const [id, { folder }] of updates) {
      const row = rows.get(id)
      if (!folder) rows.delete(id)
      else if (!row || row.updatedAt <= folder.updatedAt) rows.set(id, folder)
    }
    return [...rows.values()].sort((a, b) => b.updatedAt - a.updatedAt)
  }
  private savedNote(key: string, result: unknown) {
    const change = result as
      | { folder?: Folder; doc?: Note['doc']; deletedFolder?: string }
      | undefined
    const folder = change?.folder
    const id = folder?.id ?? change?.deletedFolder
    if (!id) return false
    const docKey = 'folder:' + id
    this.recentNotes().set(id, { folder, until: Date.now() + 75000 })
    if (!folder) this.drop(docKey)
    else if (key === 'folders' && change?.doc) {
      this.commit(docKey, this.begin(docKey), { folder, doc: change.doc })
    }
    const list = this.read<Folder[]>('folders')
    if (list && !this.writing('folders')) {
      this.begin('folders')
      this.rows.set('folders', {
        value: this.mergeFolders(list.value),
        at: Date.now(),
      })
      this.publish('folders')
    }
    return true
  }
  observe(key: string, notify: () => void) {
    const group = this.observers.get(key) ?? new Set()
    group.add(notify)
    this.observers.set(key, group)
    return () => {
      group.delete(notify)
      if (!group.size) this.observers.delete(key)
    }
  }
  private publish(key: string) {
    this.observers.get(key)?.forEach((fn) => fn())
  }
  writing(key: string) {
    return this.writes.has(key)
  }
  valid(key: string, revision: number) {
    return this.versions.get(key) === revision && !this.writing(key)
  }
  write<T, R>(
    key: string,
    patch?: (value: T, result?: R) => T,
    protect?: (prev: T, next: T) => (incoming: T) => T,
  ) {
    if (this.writing(key)) return
    const previous = this.read<T>(key)
    const optimistic = previous && patch ? patch(previous.value) : undefined
    const id = this.begin(key)
    this.writes.set(key, id)
    if (previous && optimistic !== undefined)
      this.rows.set(key, { ...previous, value: optimistic })
    this.publish(key)
    const settle = (success: boolean, result?: R) => {
      if (this.writes.get(key) !== id) return false
      if (previous && patch && success) {
        let value = patch(previous.value, result)
        if (key.startsWith('folder:')) {
          const folder = (result as { folder?: Folder })?.folder
          if (folder) value = { ...value, folder }
        }
        if (protect) {
          const fences = this.fences.get(key) ?? []
          const merge = protect(previous.value, value)
          fences.push({
            until: Date.now() + 75000,
            merge: (incoming) => merge(incoming as T),
          })
          this.fences.set(key, fences.slice(-64))
        }
        this.rows.set(key, { value, at: Date.now() })
      } else if (previous) this.rows.set(key, previous)
      this.writes.delete(key)
      this.begin(key)
      const noteSaved =
        success &&
        (key === 'folders' || key.startsWith('folder:')) &&
        this.savedNote(key, result)
      this.publish(key)
      // Acknowledged notes already have the server IDs, item count and version.
      if (success && !noteSaved) this.invalidateAfterWrite(key, true)
      return true
    }
    return {
      finish: (result: R) => settle(true, result),
      rollback: () => settle(false),
    }
  }

  read<T>(key: string) {
    return this.rows.get(key) as Snapshot<T> | undefined
  }
  begin(key: string) {
    const revision = ++this.revision
    this.versions.set(key, revision)
    return revision
  }
  commit<T>(key: string, revision: number, value: T) {
    if (!this.valid(key, revision)) return
    if (key === 'folders' && Array.isArray(value))
      value = this.mergeFolders(value) as T
    if (key.startsWith('folder:')) {
      const current = this.read<Note>(key)?.value
      const incoming = value as Note
      if (
        current &&
        incoming?.folder &&
        (incoming.folder.updatedAt < current.folder.updatedAt ||
          (this.recentlySaved(key) &&
            incoming.folder.updatedAt === current.folder.updatedAt))
      )
        return
    }
    const fences = this.fences.get(key)
    if (fences) {
      const retained = fences.filter((f) => {
        if (f.until < Date.now()) return false
        const next = f.merge(value) as T
        if (next === value) return false
        value = next
        return true
      })
      this.fences.set(key, retained)
    }
    const snapshot = { value, at: Date.now() }
    this.rows.delete(key)
    this.rows.set(key, snapshot)
    if (this.rows.size > 32) {
      const oldest = Array.from(this.rows.keys()).find(
        (k) => !this.writing(k) && !this.observers.has(k),
      )
      if (oldest) this.drop(oldest)
    }
    this.publish(key)
    return snapshot
  }
  drop(key: string) {
    this.rows.delete(key)
    this.versions.delete(key)
    this.fences.delete(key)
    this.publish(key)
  }
  private listeners = new Map<string, Set<() => void>>()
  subscribe(key: string, refresh: () => void) {
    const group = this.listeners.get(key) ?? new Set<() => void>()
    group.add(refresh)
    this.listeners.set(key, group)
    return () => {
      group.delete(refresh)
      if (!group.size) this.listeners.delete(key)
    }
  }
  invalidateAfterWrite(key: string, keep = false) {
    const affected = new Set([key])
    if (key.startsWith('folder:')) affected.add('folders')
    if (key === 'board') {
      affected.add('dashboard')
      for (const other of [...this.versions.keys(), ...this.listeners.keys()]) {
        if (other.startsWith('sessions:') || other.startsWith('report:'))
          affected.add(other)
      }
    }
    for (const other of affected) {
      if (!keep) this.drop(other)
      else if (other !== key && !this.writing(other)) this.begin(other)
      if (keep || other !== key)
        this.listeners.get(other)?.forEach((refresh) => refresh())
    }
  }
  clear() {
    this.checkIn = { session: 0, time: 0 }
    this.noteWrites.clear()
    this.rows.clear()
    this.versions.clear()
    this.writes.clear()
    this.fences.clear()
    this.observers.forEach((_, key) => this.publish(key))
  }
}
