// The main window owns the connection. Block transport writes as well as UI
// interactions so shortcuts, delayed saves and retries cannot bypass recovery.
let blocked = false
let disconnect: (() => void) | undefined

export function watchConnection(listener?: () => void) {
  disconnect = listener
  if (!listener) blocked = false
}
export function pauseWrites(value: boolean) {
  blocked = value
}
export function writesPaused() {
  return blocked || (typeof navigator !== "undefined" && navigator.onLine === false)
}
export function connectionLost() {
  disconnect?.()
}
