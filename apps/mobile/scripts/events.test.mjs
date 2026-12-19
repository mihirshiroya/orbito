import test from 'node:test'
import assert from 'node:assert/strict'
import { timerFrames } from '../src/events.ts'
test('timer frames split across chunks, multiple states and unavailable events', () => {
  let count = 0
  const receive = timerFrames(() => count++)
  const send = (s) => receive(new TextEncoder().encode(s))
  send('event: unavail')
  send('able\ndata: {}\n\nevent: st')
  assert.equal(count, 0)
  send('ate\ndata: {}\n')
  send('\n')
  assert.equal(count, 1)
  send(
    'event: completed\ndata: {}\n\nevent: state\r\ndata: {}\r\n\r\nevent: state\ndata: {}\n\n',
  )
  assert.equal(count, 2)
})
