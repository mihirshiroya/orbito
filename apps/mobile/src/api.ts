import type { Values, Streaks } from '../../../Frontend/src/pages/preferences/model'

export type Preferences = {
  fields: Values
  onboardingComplete: boolean
  habitStreaks: Streaks
}

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function createApi(origin: string, development = false) {
  const url = new URL(origin)
  const local = ['localhost', '127.0.0.1', '10.0.2.2'].includes(url.hostname)
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      (url.protocol !== 'https:' && !(development && local && url.protocol === 'http:'))) {
    throw new Error('Expected an HTTPS API origin or a local development server')
  }

  async function request<T>(path: string, token?: string, body?: object, method = 'GET'): Promise<T> {
    const response = await fetch(url.origin + path, {
      method,
      credentials: 'omit',
      headers: {
        Accept: 'application/json',
        ...(body && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: 'Bearer ' + token }),
      },
      body: body && JSON.stringify(body),
    })
    const data = await response.json().catch(() => null)
    if (!response.ok || !data || data.success === false) {
      throw new ApiError(response.status, data?.message || 'Could not reach Orbito')
    }
    return data
  }

  return {
    ready: () => request<{database: boolean}>('/health/ready'),
    preferences: (token: string, patch?: Values) =>
      request<Preferences>('/api/preferences?tz=' + new Date().getTimezoneOffset(),
        token, patch, patch ? 'PATCH' : 'GET'),
  }
}
