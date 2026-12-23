import type { Board, Task } from './api'
import { boardFence, transition } from './optimistic'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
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
  const { account, run, cache } = useSession()
  const subscribe = useCallback(
    (notify: () => void) => cache.observe('board', notify),
    [cache],
  )
  const board = useSyncExternalStore(subscribe, () =>
    cache.read<Board>('board'),
  )?.value
  const writing = useSyncExternalStore(subscribe, () => cache.writing('board'))
  const [listeners] = useState(() => new Set<Listener>())
  const [timer, setTimer] = useState<TimerState>()
  const clockOffset = useRef(0)
  const latest = useRef<TimerState | undefined>(undefined)
  const [ack, setAck] = useState(() => cache.checkIn)
  const [paused, setPaused] = useState<number | null>(null)
  const [due, setDue] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const minutes = Number(account?.preferences.fields.reminderMinutes || 15)
  const signal = useCallback(
    (raw: string) => {
      let state: TimerState
      try {
        state = JSON.parse(raw)
      } catch {
        return
      }
      const last = latest.current
      if (
        !state ||
        !Number.isFinite(state.serverTime) ||
        (last && state.serverTime <= last.serverTime)
      )
        return
      latest.current = state
      if (
        last &&
        last.status === state.status &&
        last.taskId === state.taskId &&
        last.sessionStartedAt === state.sessionStartedAt &&
        last.taskTitle === state.taskTitle
      )
        return
      clockOffset.current = state.serverTime - Date.now()
      setTimer(state)
      setDue(false)
      setError('')
      if (last) listeners.forEach((fn) => void fn())
    },
    [listeners],
  )
  useTimerStream(signal)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        latest.current = undefined
        setTimer(undefined)
        setDue(false)
      }
    })
    return () => sub.remove()
  }, [])
  const matches =
    timer &&
    timer.sessionStartedAt !== paused &&
    (!board ||
      (board.activeSession?.taskId === timer.taskId &&
        board.activeSession &&
        Math.abs(
          board.activeSession.startedAt - (timer.sessionStartedAt ?? 0),
        ) < 30000))
  useEffect(() => {
    setDue(false)
    if (!timer || !matches || busy || writing) return
    const at = checkAt(
      timer,
      minutes,
      ack.session === timer.sessionStartedAt ? ack.time : 0,
    )
    if (at === null) return
    const id = setTimeout(
      () => setDue(true),
      Math.max(0, at - Date.now() - clockOffset.current),
    )
    return () => clearTimeout(id)
  }, [timer, minutes, ack, matches, busy, writing])
  function confirm() {
    if (!timer?.sessionStartedAt) return
    cache.checkIn = {
      session: timer.sessionStartedAt,
      time: Date.now() + clockOffset.current,
    }
    setAck(cache.checkIn)
    setDue(false)
    setError('')
  }
  async function pause() {
    if (!timer?.taskId || busy || !matches) return
    const task = timer.taskId
    const txn = cache.write<Board, Task>(
      'board',
      transition(task, 'hold'),
      boardFence,
    )
    if (!txn) return
    setBusy(true)
    setDue(false)
    try {
      const result = await run((t) => api!.taskAction(t, task, 'hold'))
      if (txn.finish(result)) setPaused(timer.sessionStartedAt)
    } catch {
      txn.rollback()
      setError('Could not pause this task. Check your connection.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <BoardContext.Provider value={listeners}>
      {children}
      {timer && matches && due && !writing && !busy && (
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
