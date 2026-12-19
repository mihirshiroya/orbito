// SecureStore permits alphanumeric characters, ".", "-" and "_".
// Distinguish host punctuation and ports when changing environments.
export function credentialKey(origin: string) {
  const normalized = origin ? new URL(origin).origin : 'unconfigured'
  return (
    'orbito.refresh.' +
    Array.from(normalized, (ch) =>
      ch.charCodeAt(0).toString(16).padStart(2, '0'),
    ).join('')
  )
}
export function resetToken(input: unknown) {
  return typeof input === 'string' && /^[0-9a-f]{64}$/.test(input)
    ? input
    : undefined
}
export function rejectedRefresh(status: number) {
  // The existing Go endpoint uses 404 for invalid or missing refresh credentials.
  return [400, 401, 403, 404].includes(status)
}
