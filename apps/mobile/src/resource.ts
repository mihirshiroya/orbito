import { useCallback, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { useSession } from './session'
import { ApiError } from './api'

export function useResource<T>(
  key: string,
  fetcher: (token: string) => Promise<T>,
) {
  const { run, cache } = useSession()
  const [view, setView] = useState(() => ({
    key,
    snapshot: cache.read<T>(key),
  }))
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(false)
  const [pending, setPending] = useState(false)
  const sequence = useRef(0)
  const locked = useRef(false)
  const reading = useRef(false)
  const focused = useRef(false)
  const retry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const reload = useCallback(
    async function refresh() {
      clearTimeout(retry.current)
      const request = ++sequence.current
      reading.current = true
      const revision = cache.begin(key)
      try {
        const next = await run(fetcher)
        if (request === sequence.current) {
          const snapshot = cache.commit(key, revision, next)
          if (snapshot) setView({ key, snapshot })
          setOffline(false)
          setError('')
        }
      } catch (e) {
        if (request !== sequence.current) return
        if (e instanceof ApiError && [401, 403, 404].includes(e.status)) {
          cache.drop(key)
          setView({ key, snapshot: undefined })
          setOffline(true)
          setError('This item is no longer available.')
          return
        }
        const cached = cache.read<T>(key)
        setOffline(true)
        setView({ key, snapshot: cached })
        setError(
          cached
            ? 'Read only · Last synced ' + new Date(cached.at).toLocaleString()
            : 'Unable to load data. Check your connection.',
        )
        if (focused.current && (!(e instanceof ApiError) || e.status >= 500))
          retry.current = setTimeout(refresh, 15000)
      } finally {
        if (request === sequence.current) reading.current = false
      }
    },
    [key, cache, fetcher, run],
  )
  useFocusEffect(
    useCallback(() => {
      focused.current = true
      void reload()
      const unsubscribe = cache.subscribe(key, () => {
        if (focused.current) void reload()
      })
      const poll = setInterval(() => {
        if (focused.current && !reading.current && !locked.current)
          void reload()
      }, 30000)
      const sub = AppState.addEventListener('change', (state) => {
        focused.current = state === 'active'
        if (focused.current) void reload()
        else clearTimeout(retry.current)
      })
      return () => {
        focused.current = false
        clearInterval(poll)
        unsubscribe()
        sub.remove()
        clearTimeout(retry.current)
        sequence.current++
      }
    }, [reload, key, cache]),
  )
  async function mutate(action: (token: string) => Promise<unknown>) {
    if (locked.current || offline) return false
    locked.current = true
    setPending(true)
    setError('')
    try {
      await run(action)
      cache.invalidateAfterWrite(key)
      await reload()
      return true
    } catch (e) {
      if (e instanceof ApiError && [404, 409].includes(e.status)) {
        cache.invalidateAfterWrite(key)
        await reload()
      }
      setError(
        e instanceof ApiError
          ? e.message
          : 'Save not confirmed. Refresh before trying again.',
      )
      if (!(e instanceof ApiError)) setOffline(true)
      return false
    } finally {
      locked.current = false
      setPending(false)
    }
  }
  const data =
    view.key === key ? view.snapshot?.value : cache.read<T>(key)?.value
  return { data, error, pending, offline, reload, mutate }
}
