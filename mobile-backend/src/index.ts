import { Hono } from 'hono'
import { neon } from '@neondatabase/serverless'

type Bindings = {
  DATABASE_URL: string
  JWT_SECRET: string
  JWT_REFRESH_SECRET: string
}

const app = new Hono<{ Bindings: Bindings }>()

app.get('/', (c) => {
  return c.json({
    success: true,
    message: 'Orbito Mobile API is running'
  })
})

app.get('/health', (c) => {
  return c.json({
    success: true
  })
})

app.get('/health/ready', async (c) => {
  try {
    const sql = neon(c.env.DATABASE_URL)

    await sql`SELECT 1`

    return c.json({
      success: true,
      database: true,
      cache: false
    })
  } catch {
    return c.json({
      success: false,
      database: false
    }, 503)
  }
})

export default app