// One cache per signed-in session. Never serialize note bodies or task data.
export type Snapshot<T> = { value: T; at: number }
export class SessionCache {
  private rows = new Map<string, Snapshot<unknown>>()
  private versions = new Map<string, number>()
  private revision = 0
  read<T>(key: string) {
    return this.rows.get(key) as Snapshot<T> | undefined
  }
  begin(key: string) {
    const revision = ++this.revision
    this.versions.set(key, revision)
    return revision
  }
  commit<T>(key: string, revision: number, value: T) {
    if (this.versions.get(key) !== revision) return
    const snapshot = { value, at: Date.now() }
    this.rows.delete(key)
    this.rows.set(key, snapshot)
    if (this.rows.size > 32) this.drop(this.rows.keys().next().value!)
    return snapshot
  }
  drop(key: string) {
    this.rows.delete(key)
    this.versions.delete(key)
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
  invalidateAfterWrite(key: string) {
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
      this.drop(other)
      if (other !== key)
        this.listeners.get(other)?.forEach((refresh) => refresh())
    }
  }
  clear() {
    this.rows.clear()
    this.versions.clear()
  }
}
