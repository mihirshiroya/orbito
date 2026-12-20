import { bindings, defineConfig, exports } from 'cf/config'
import * as entrypoint from './src/index.ts' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'orbito-mobile-api',
    compatibilityDate: '2026-12-16',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint,
    exports: {
      Limits: exports.durableObject({ storage: 'sqlite' }),
      Timers: exports.durableObject({ storage: 'sqlite' }),
    },
    env: {
      NODE_ENV: bindings.text('production'),
      DATABASE_URL: bindings.secret(),
      JWT_SECRET: bindings.secret(),
      JWT_REFRESH_SECRET: bindings.secret(),
    },
  },
})
