import { Client } from '@neondatabase/serverless'
import type { Context, Hono } from 'hono'
export type Row = Record<string, any>
export type Env = {
  DATABASE_URL: string
  JWT_SECRET: string
  JWT_REFRESH_SECRET: string
  JWT_EXPIRE?: string
  JWT_REFRESH_EXPIRE?: string
  CORS_ORIGINS?: string
  GOOGLE_CLIENT_SECRET?: string
  GOOGLE_CALLBACK_URL?: string
  GOOGLE_CLIENT_ID?: string
  CLIENT_URL?: string
  EMAIL_FROM?: string
  RESEND_API_KEY?: string
  BCRYPT_ROUNDS?: string
  NODE_ENV?: string
  TIMERS?: DurableObjectNamespace
  LIMITS?: DurableObjectNamespace
}
export type Connection = {
  connect(): Promise<unknown>
  end(): Promise<unknown>
  query(sql: string, args: any[]): Promise<{ rows: Row[] }>
}
export class DB {
  constructor(public conn: Connection) {}
  async all(sql: string, ...args: any[]) {
    return (await this.conn.query(sql, args)).rows
  }
  async one(sql: string, ...args: any[]) {
    return (await this.all(sql, ...args))[0]
  }
}
export const connect = (env: Env) =>
  new Client({ connectionString: env.DATABASE_URL })
export type Schema = {
  Bindings: Env
  Variables: { db: DB; user: Row; body: Row; after: Array<() => Promise<void>> }
}
export type App = Hono<Schema>
export type C = Context<Schema>
export class Failure extends Error {
  constructor(
    public status: number,
    message: string,
    public errors?: Row[],
  ) {
    super(message)
  }
}
export function fail(status: number, message: string): never {
  throw new Failure(status, message)
}
export const clean = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
export const id = () => crypto.randomUUID()
export const ok = (
  c: C,
  data?: Row,
  message?: string,
  status: 200 | 201 = 200,
) => c.json({ success: true, message, data }, status)
export const ms = (row: Row) =>
  Object.fromEntries(
    Object.entries(row)
      .filter(([k]) => k !== 'userId')
      .map(([k, v]) => [k, v instanceof Date ? +v : v]),
  )
export const date = (time: number) => new Date(time).toISOString().slice(0, 10)
export const offset = (c: C) => {
  const tz = parseInt(c.req.query('tz') || '0')
  return Math.abs(tz) <= 840 ? tz * 60000 : 0
}
export const day = 86400000
export const publicUser = (u: Row) =>
  Object.fromEntries(
    'id email firstName lastName isEmailVerified isActive role provider googleId avatar lastLoginAt emailVerifiedAt totalFocusHours pfpFrame createdAt updatedAt'
      .split(' ')
      .map((k) => [k, u[k]]),
  )
