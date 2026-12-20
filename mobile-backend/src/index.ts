import app from '../worker'

export { Limits, Timers } from '../worker'

type WorkerEnv = Env & {
  HYPERDRIVE: Hyperdrive
}

export default {
  fetch(request, env, ctx) {
    const namespaces = (ctx.exports ?? {}) as unknown as {
      Limits: DurableObjectNamespace
      Timers: DurableObjectNamespace
    }

    return app.fetch(
      request,
      {
        LIMITS: namespaces.Limits,
        TIMERS: namespaces.Timers,
        ...env,
        HYPERDRIVE: env.HYPERDRIVE,
      },
      ctx,
    )
  },
} satisfies ExportedHandler<WorkerEnv>