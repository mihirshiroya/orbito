import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Modal, View, AppState } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { api, useSession } from './session'
import { useTimerStream } from './live'
import { checkAt, type TimerState } from './checkin'
import { Action, Heading, Body, Screen, Card } from './ui'

type Listener = () => Promise<void>
const BoardContext = createContext<Set<Listener> | null>(null)
export function useBoardRefresh(reload: Listener) {
  const listeners = useContext(BoardContext)
  useFocusEffect(
    useCallback(() => {
      listeners?.add(reload)
      return () => {
        listeners?.delete(reload)
      }
    }, [reload, listeners]),
  )
}

export function Monitor({ children }: { children: ReactNode }) {
  const { account, run } = useSession()
  const [listeners] = useState(() => new Set<Listener>())
  const [timer, setTimer] = useState<TimerState>()
  const clockOffset = useRef(0)
  const confirmed = useRef({ session: 0, time: 0 })
  const [due, setDue] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const minutes = Number(account?.preferences.fields.reminderMinutes || 15)
  const signal = useCallback(
    (raw: string) => {
      const state: TimerState = JSON.parse(raw)
      if (typeof state.serverTime !== 'number') return
      clockOffset.current = state.serverTime - Date.now()
      setTimer(state)
      if (state.sessionStartedAt !== confirmed.current.session) {
        confirmed.current = { session: state.sessionStartedAt ?? 0, time: 0 }
        setError('')
        setDue(false)
      }
      listeners.forEach((fn) => void fn())
    },
    [listeners],
  )
  useTimerStream(signal)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        setTimer(undefined)
        setDue(false)
      }
    })
    return () => sub.remove()
  }, [])
  useEffect(() => {
    if (!timer) return
    const at = checkAt(timer, minutes, confirmed.current.time)
    if (at === null) {
      setDue(false)
      return
    }
    const delay = Math.max(0, at - Date.now() - clockOffset.current)
    if (delay > 0) setDue(false)
    const id = setTimeout(() => setDue(true), delay)
    return () => clearTimeout(id)
  }, [timer, minutes])
  function confirm() {
    confirmed.current.time = Date.now() + clockOffset.current
    setDue(false)
    setError('')
  }
  async function pause() {
    if (!timer?.taskId || busy) return
    setBusy(true)
    try {
      const task = timer.taskId
      await run((t) => api!.taskAction(t, task, 'hold'))
      setDue(false)
    } catch {
      setError('Could not pause this task. Check your connection.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <BoardContext.Provider value={listeners}>
      {children}
      {timer && due && (
        <Modal visible animationType="fade" onRequestClose={confirm}>
          <Screen title="Focus check-in">
            <Card>
              <View style={{ gap: 16 }}>
                <Heading>Still working on {timer.taskTitle}?</Heading>
                {error ? <Body>{error}</Body> : null}
                <Action
                  title="Keep working"
                  onPress={confirm}
                  disabled={busy}
                />
                <Action title="Pause task" onPress={pause} busy={busy} />
              </View>
            </Card>
          </Screen>
        </Modal>
      )}
    </BoardContext.Provider>
  )
}
