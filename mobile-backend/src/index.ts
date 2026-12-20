import app from '../worker'
export { Limits, Timers } from '../worker'

// cf exposes same-Worker Durable Objects through execution context exports.
// Wrangler also supports explicit namespace bindings.
export default {
  fetch(request, env, ctx) {
    const namespaces = (ctx.exports ?? {}) as unknown as {
      Limits: DurableObjectNamespace
      Timers: DurableObjectNamespace
    }
    return app.fetch(request, {
      LIMITS: namespaces.Limits,
      TIMERS: namespaces.Timers,
      ...env,
    }, ctx)
  },
} satisfies ExportedHandler<Env>
