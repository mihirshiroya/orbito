// One object per client IP and budget. Use the same 15-minute sliding
// window approximation as httprate. Storage input gates serialize updates.
export class Limits {
  constructor(private state: DurableObjectState) {}
  async fetch(request: Request) {
    const path = new URL(request.url).pathname
    const max = path === '/auth' ? 5 : path === '/general' ? 100 : 2000
    const span = 900000,
      now = Date.now(),
      window = Math.floor(now / span)
    const old = await this.state.storage.get<{
      window: number
      current: number
      previous: number
    }>('bucket')
    const current = old?.window === window ? old.current : 0
    const previous =
      old?.window === window
        ? old.previous
        : old?.window === window - 1
          ? old.current
          : 0
    if (current + Math.floor(previous * (1 - (now % span) / span)) >= max)
      return new Response(null, { status: 429 })
    await this.state.storage.put('bucket', {
      window,
      current: current + 1,
      previous,
    })
    if (!current) await this.state.storage.setAlarm((window + 2) * span)
    return new Response(null, { status: 204 })
  }
  async alarm() {
    await this.state.storage.deleteAll()
  }
}
