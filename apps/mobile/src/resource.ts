import { boardFence, type Patch } from './optimistic'
import { useCallback, useRef, useState, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { useSession } from './session'
import { ApiError } from './api'

export function useResource<T>(
  key: string,
  fetcher: (token: string) => Promise<T>,
) {
  const { run, cache } = useSession()
  const subscribe = useCallback(
    (notify: () => void) => cache.observe(key, notify),
    [cache, key],
  )
  const snapshot = useSyncExternalStore(subscribe, () => cache.read<T>(key))
  const pending = useSyncExternalStore(subscribe, () => cache.writing(key))
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(false)

  const sequence = useRef(0)

  const reading = useRef(false)
  const focused = useRef(false)
  const retry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const reload = useCallback(
    async function refresh() {
      if (cache.writing(key)) return
      clearTimeout(retry.current)
      const request = ++sequence.current
      reading.current = true
      const revision = cache.begin(key)
      try {
        const next = await run(fetcher)
        if (request === sequence.current && cache.valid(key, revision)) {
          cache.commit(key, revision, next)
          setOffline(false)
          setError('')
        }
      } catch (e) {
        if (request !== sequence.current || !cache.valid(key, revision)) return
        if (
          e instanceof ApiError &&
          e.status === 404 &&
          cache.recentlySaved(key) &&
          cache.read(key)
        ) {
          if (focused.current) retry.current = setTimeout(refresh, 15000)
          return
        }
        if (e instanceof ApiError && [401, 403, 404].includes(e.status)) {
          cache.drop(key)

          setOffline(true)
          setError('This item is no longer available.')
          return
        }
        const cached = cache.read<T>(key)
        setOffline(true)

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
        if (focused.current && !reading.current && !cache.writing(key))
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
  async function mutate<R>(
    action: (token: string) => Promise<R>,
    patch?: Patch<T, R>,
  ) {
    if (offline) return false
    const transaction = cache.write<T, R>(
      key,
      patch,
      key === 'board'
        ? (boardFence as unknown as (prev: T, next: T) => (incoming: T) => T)
        : undefined,
    )
    if (!transaction) return false
    setError('')
    try {
      const result = await run(action)
      return transaction.finish(result)
    } catch (e) {
      if (!transaction.rollback()) return false
      if (e instanceof ApiError && [404, 409].includes(e.status)) void reload()
      setError(
        e instanceof ApiError
          ? e.message
          : 'Save not confirmed. Refresh before trying again.',
      )
      if (!(e instanceof ApiError)) {
        setOffline(true)
        if (focused.current) retry.current = setTimeout(reload, 3000)
      }
      return false
    }
  }
  return { data: snapshot?.value, error, pending, offline, reload, mutate }
}
