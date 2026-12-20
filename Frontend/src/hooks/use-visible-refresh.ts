import { useEffect, useRef } from 'react'

// Keep the same cadence across re-renders, but consult the latest editor state.
export function useVisibleRefresh(refresh: () => Promise<unknown> | undefined) {
  const latest = useRef(refresh)
  useEffect(() => { latest.current = refresh }, [refresh])
  useEffect(() => {
    let busy = false
    async function sync() {
      if (busy || document.visibilityState !== 'visible' || !navigator.onLine) return
      busy = true
      try {
        // Redux thunks resolve to an action, including on request failure.
        await latest.current()
      } finally {
        busy = false
      }
    }
    const timer = window.setInterval(sync, 30_000)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('online', sync)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('online', sync)
    }
  }, [])
}
