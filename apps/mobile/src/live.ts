import { useEffect, useState, useRef } from 'react'
import { TimerLink } from '../../../packages/timer/link'
import { AppState } from 'react-native'

import { fetch as stream } from 'expo/fetch'
import { api, useSession } from './session'
import { ApiError } from './api'
import { timerFrames } from './events'

export function useTimerStream(onState: (data: string) => void) {
  const { run, cache } = useSession()
  const [blocked, setBlocked] = useState(false)
  const current = useRef({ run, onState })
  current.current = { run, onState }
  useEffect(() => {
    const link = new TimerLink(
      async () => {
        if (cache.writing('board')) return false
        const revision = cache.begin('board')
        const board = await current.current.run(api!.freshBoard)
        if (!cache.valid('board', revision)) return false
        cache.commit('board', revision, board)
        return true
      },
      async (id) => {
        await current.current.run((t) => api!.heartbeat(t, id))
      },
      (value) => {
        api!.pauseWrites(value)
        setBlocked(value)
      },
    )
    api!.onDisconnect(() => link.disconnect())
    let controller: AbortController | undefined
    let retry: ReturnType<typeof setTimeout> | undefined
    let delay = 2000
    function stop() {
      controller?.abort()
      clearTimeout(retry)
    }
    async function connect() {
      stop()
      controller = new AbortController()
      const { signal } = controller
      try {
        const response = await current.current.run(async (token) => {
          const res = await stream(api!.timerUrl, {
            credentials: 'omit',
            headers: {
              Accept: 'text/event-stream',
              'Cache-Control': 'no-cache, no-store',
              Authorization: 'Bearer ' + token,
            },
            signal,
          })
          if (!res.ok) throw new ApiError(res.status, 'Timer disconnected')
          return res
        })
        const reader = response.body?.getReader()
        if (!reader) return

        const receive = timerFrames((data) => {
          let frame
          try {
            frame = JSON.parse(data)
          } catch {
            return
          }
          if (!Number.isFinite(frame?.serverTime)) return
          current.current.onState(data)
          void link.frame(
            frame.status === 'running' ? (frame.sessionId ?? '') : '',
          )
          delay = 2000
        })
        try {
          while (!signal.aborted) {
            const { done, value } = await reader.read()
            if (done) break
            if (value && !signal.aborted) receive(value)
          }
        } finally {
          await reader.cancel()
        }
      } catch {
        // Focus and resume still trigger normal REST refreshes.
      } finally {
        if (!signal.aborted) {
          link.disconnect()
          retry = setTimeout(connect, delay)
          delay = Math.min(60000, delay * 2)
        }
      }
    }
    const watchdog = setInterval(() => {
      if (AppState.currentState === 'active' && link.stalled()) void connect()
    }, 5000)
    if (AppState.currentState !== 'background') void connect()
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void connect()
      else {
        stop()
        link.disconnect()
      }
    })
    return () => {
      clearInterval(watchdog)
      link.dispose()
      api!.onDisconnect()
      api!.pauseWrites(false)
      sub.remove()
      stop()
    }
  }, [cache])
  return blocked
}
