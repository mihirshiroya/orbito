// The existing Go timer emits a single event and JSON data line per frame.
// Use the state signal to refetch the authoritative board, including deletions.
export function timerFrames(onState: () => void) {
  const decoder = new TextDecoder()
  let buffer = ''
  return (chunk: Uint8Array) => {
    buffer += decoder.decode(chunk, { stream: true })
    const frames = buffer.split(/\r?\n\r?\n/)
    buffer = frames.pop() ?? ''
    if (buffer.length > 262144) throw new Error('Invalid timer stream')
    if (frames.some((frame) => /^event: state\r?$/m.test(frame))) onState()
  }
}
