import { useCallback } from 'react'
import { AppState } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { fetch as stream } from 'expo/fetch'
import { api, useSession } from './session'
import { ApiError } from './api'
import { timerFrames } from './events'

export function useLiveBoard(reload: () => Promise<void>) {
  const { run } = useSession()
  useFocusEffect(
    useCallback(() => {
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
          const response = await run(async (token) => {
            const res = await stream(api!.timerUrl, {
              credentials: 'omit',
              headers: {
                Accept: 'text/event-stream',
                Authorization: 'Bearer ' + token,
              },
              signal,
            })
            if (!res.ok) throw new ApiError(res.status, 'Timer disconnected')
            return res
          })
          const reader = response.body?.getReader()
          if (!reader) return
          let first = true
          const receive = timerFrames(() => {
            if (!first || delay > 2000) void reload()
            delay = 2000
            first = false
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
            retry = setTimeout(connect, delay)
            delay = Math.min(60000, delay * 2)
          }
        }
      }
      if (AppState.currentState !== 'background') void connect()
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') void connect()
        else stop()
      })
      return () => {
        sub.remove()
        stop()
      }
    }, [run, reload]),
  )
}
