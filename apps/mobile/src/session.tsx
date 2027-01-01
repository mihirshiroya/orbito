import { credentialKey, rejectedRefresh } from './security'
import { SessionCache } from './cache'
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { AppState, Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import {
  createApi,
  ApiError,
  type Login,
  type GoogleIdentity,
  type Tokens,
  type Preferences,
  type User,
} from './api'
import { Screen, Action, Feedback } from './ui'

const local = Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1'
const origin =
  process.env.EXPO_PUBLIC_API_URL ||
  (__DEV__ ? 'http://' + local + ':5000' : '')
export const api = origin ? createApi(origin, __DEV__) : null
const key = credentialKey(origin)
type Account = { user: User; preferences: Preferences }
function useSessionState() {
  const [cache] = useState(() => new SessionCache())
  const [account, setAccount] = useState<Account>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [session] = useState<{
    access?: string
    flight?: Promise<string>
    revision?: number
    generation: number
  }>({ generation: 0 })
  async function store(tokens: Tokens) {
    await SecureStore.setItemAsync(key, tokens.refreshToken, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    })
    session.access = tokens.accessToken
    return tokens.accessToken
  }
  async function refresh() {
    if (!session.flight)
      session.flight = (async () => {
        const token = await SecureStore.getItemAsync(key)
        try {
          if (!token) throw new ApiError(401, 'Please sign in again')
          return await store(await api!.refresh(token))
        } catch (e) {
          if (e instanceof ApiError && rejectedRefresh(e.status)) {
            session.generation++
            session.access = undefined
            cache.clear()
            setAccount(undefined)
            await SecureStore.deleteItemAsync(key)
          }
          throw e
        }
      })().finally(() => {
        session.flight = undefined
      })
    return session.flight
  }
  async function run<T>(operation: (token: string) => Promise<T>) {
    const current = session.access
    const generation = session.generation
    if (!current) throw new Error('Sign in required')
    try {
      return await operation(current)
    } catch (e) {
      if (
        !(e instanceof ApiError) ||
        e.status !== 401 ||
        !session.access ||
        generation !== session.generation
      )
        throw e
      const access =
        current === session.access ? await refresh() : session.access
      if (generation !== session.generation) throw e
      return operation(access)
    }
  }
  function revision() {
    session.revision = (session.revision ?? 0) + 1
    return session.revision
  }
  async function load() {
    const id = revision()
    const generation = session.generation
    const [user, preferences] = await Promise.all([
      run(api!.profile),
      run(api!.preferences),
    ])
    if (generation === session.generation && id === session.revision)
      setAccount({ user, preferences })
  }
  async function restore() {
    setLoading(true)
    setError('')
    try {
      if (!api) throw new Error('Missing API origin')
      if (await SecureStore.getItemAsync(key)) {
        await refresh()
        await load()
      }
    } catch (e) {
      if (!(e instanceof ApiError && rejectedRefresh(e.status)))
        setError('Sync paused. Retry to continue.')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void restore()
  }, [])
  useEffect(() => {
    if (!error || loading || !api) return
    const retry = setTimeout(() => void restore(), 15000)
    return () => clearTimeout(retry)
  }, [error, loading])
  async function login(body: Login, register: boolean) {
    await store(await api!.login(body, register))
    await load()
  }
  async function logout() {
    cache.clear()
    session.generation++
    session.access = undefined
    await session.flight?.catch(() => {})
    const token = await SecureStore.getItemAsync(key)
    await SecureStore.deleteItemAsync(key)
    session.access = undefined
    setAccount(undefined)
    if (token) void api!.logout(token).catch(() => {})
  }
  useEffect(() => {
    if (!account) return
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load().catch(() => {})
    })
    return () => sub.remove()
  }, [account])
  async function save(
    patch: Preferences['fields'],
    finish = false,
    baseline?: Preferences,
  ) {
    const generation = session.generation
    const preferences = await run((token) =>
      api!.preferences(token, patch, finish, baseline),
    )
    revision()
    if (generation === session.generation)
      setAccount(
        (prev) =>
          prev && {
            ...prev,
            preferences,
          },
      )
  }
  return {
    googleLogin: async (identity: GoogleIdentity) => {
      await store(await api!.googleLogin(identity))
      await load()
    },
    cache,
    account,
    run,
    save,
    login,
    logout,
    load,
    loading,
    error,
    restore,
  }
}
const Context = createContext<ReturnType<typeof useSessionState> | null>(null)
export function useSession() {
  return useContext(Context)!
}
export function SessionProvider({ children }: { children: ReactNode }) {
  const value = useSessionState()
  if (value.loading || value.error)
    return (
      <Screen>
        <Feedback kind="loading" message={value.error || 'Opening Orbito…'} />
        {value.error ? <Action title="Retry" onPress={value.restore} /> : null}
      </Screen>
    )
  return <Context.Provider value={value}>{children}</Context.Provider>
}
