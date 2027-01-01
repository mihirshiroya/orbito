// One job at a time. Reconciliation takes priority over renewals. User
// mutations are never queued for replay across a lost connection.
export class TimerLink {
  private generation = 0
  private pending = false
  private blocked = false
  private session = ''
  private renewAt = 0
  private lastFrame = Date.now()
  private disposed = false
  private readonly refresh: () => Promise<boolean>
  private readonly renew: (id: string) => Promise<void>
  private readonly onChange: (blocked: boolean) => void

  constructor(
    refresh: () => Promise<boolean>,
    renew: (id: string) => Promise<void>,
    onChange: (blocked: boolean) => void,
  ) {
    this.refresh = refresh
    this.renew = renew
    this.onChange = onChange
  }

  disconnect() {
    if (this.disposed) return
    this.generation++
    this.renewAt = 0
    if (!this.blocked) {
      this.blocked = true
      this.onChange(true)
    }
  }

  // A stream can silently stall without reporting a transport error.
  stalled(now = Date.now()) {
    if (now - this.lastFrame < 20_000) return false
    this.lastFrame = now
    this.disconnect()
    return true
  }

  async frame(id: string, now = Date.now()) {
    if (this.disposed) return
    this.lastFrame = now
    if (this.session !== id) {
      this.session = id
      this.generation++
      this.renewAt = 0
    }
    if (this.pending) return
    const current = this.generation
    this.pending = true
    try {
      if (this.blocked) {
        if (!(await this.refresh()) || this.generation !== current) return
      }
      if (id && now >= this.renewAt) {
        await this.renew(id)
        if (this.generation !== current) return
        this.renewAt = now + 15 * 60_000
      }
      if (this.blocked) {
        this.blocked = false
        this.onChange(false)
      }
    } catch {
      if (current === this.generation) this.disconnect()
    } finally {
      this.pending = false
    }
  }

  dispose() {
    this.disposed = true
    this.generation++
  }
}
