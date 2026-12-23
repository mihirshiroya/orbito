// One cache per signed-in session. Never serialize note bodies or task data.
export type Snapshot<T> = { value: T; at: number }
export class SessionCache {
  checkIn = { session: 0, time: 0 }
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
        const value = patch(previous.value, result)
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
      this.publish(key)
      if (success) this.invalidateAfterWrite(key, true)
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
    this.rows.clear()
    this.versions.clear()
    this.writes.clear()
    this.fences.clear()
    this.observers.forEach((_, key) => this.publish(key))
  }
}
