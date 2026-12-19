import { useCallback, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { useSession } from './session'

export function useResource<T>(fetcher: (token: string) => Promise<T>) {
  const { run } = useSession()
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const sequence = useRef(0)
  const locked = useRef(false)
  const reload = useCallback(async () => {
    const request = ++sequence.current
    try {
      const next = await run(fetcher)
      if (request === sequence.current) {
        setData(next)
        setError('')
      }
    } catch (e) {
      if (request === sequence.current)
        setError(e instanceof Error ? e.message : 'Could not load data.')
    }
  }, [fetcher, run])
  useFocusEffect(
    useCallback(() => {
      void reload()
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') void reload()
      })
      return () => {
        sub.remove()
        sequence.current++
      }
    }, [reload]),
  )
  async function mutate(action: (token: string) => Promise<unknown>) {
    if (locked.current) return false
    locked.current = true
    setPending(true)
    setError('')
    try {
      await run(action)
      await reload()
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save changes.')
      return false
    } finally {
      locked.current = false
      setPending(false)
    }
  }
  return { data, error, pending, reload, mutate }
}
