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

const responseWindow = 30000
function Countdown({ deadline }: { deadline: number }) {
  const remaining = () => Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
  const [seconds, set] = useState(remaining)
  useEffect(() => {
    const id = setInterval(() => set(remaining()), 1000)
    return () => clearInterval(id)
  }, [deadline])
  return <Body>Auto-pause in {seconds}s</Body>
}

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
  const [deadline, setDeadline] = useState<number>()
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
      setDeadline(undefined)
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
        setDeadline(undefined)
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
  const pause = useCallback(async () => {
    if (
      !timer?.taskId ||
      busy ||
      !matches ||
      latest.current?.sessionStartedAt !== timer.sessionStartedAt ||
      latest.current.taskId !== timer.taskId ||
      latest.current.status !== 'running' ||
      cache.checkIn !== ack
    )
      return
    const task = timer.taskId
    const txn = cache.write<Board, Task>(
      'board',
      transition(task, 'hold'),
      boardFence,
    )
    if (!txn) return
    setBusy(true)
    setDeadline(undefined)
    try {
      const result = await run((t) => api!.taskAction(t, task, 'hold'))
      if (txn.finish(result)) setPaused(timer.sessionStartedAt)
    } catch {
      txn.rollback()
      if (latest.current?.sessionStartedAt === timer.sessionStartedAt)
        setError(
          'Could not pause this task. Check your connection and try again.',
        )
    } finally {
      setBusy(false)
    }
  }, [timer, busy, matches, cache, ack, run])

  useEffect(() => {
    setDeadline(undefined)
    if (!timer || !matches || busy || writing) return
    const at = checkAt(
      timer,
      minutes,
      ack.session === timer.sessionStartedAt ? ack.time : 0,
    )
    if (at === null) return
    // Keep one absolute deadline across timer frames, navigation and resume.
    const prompt = at - clockOffset.current
    const expires = prompt + responseWindow
    const show = setTimeout(
      () => setDeadline(expires),
      Math.max(0, prompt - Date.now()),
    )
    const hold = error
      ? undefined
      : setTimeout(() => void pause(), Math.max(0, expires - Date.now()))
    return () => {
      clearTimeout(show)
      clearTimeout(hold)
    }
  }, [timer, minutes, ack, matches, busy, writing, error, pause])
  function confirm() {
    if (!timer?.sessionStartedAt) return
    cache.checkIn = {
      session: timer.sessionStartedAt,
      time: Date.now() + clockOffset.current,
    }
    setAck(cache.checkIn)
    setDeadline(undefined)
    setError('')
  }
  return (
    <BoardContext.Provider value={listeners}>
      {children}
      {timer && matches && deadline !== undefined && !writing && !busy && (
        <Modal visible animationType="fade" onRequestClose={() => {}}>
          <Screen title="Focus check-in">
            <Card>
              <View style={{ gap: 16 }}>
                <Heading>Still working on {timer.taskTitle}?</Heading>
                {error ? (
                  <Body>{error}</Body>
                ) : (
                  <Countdown key={deadline} deadline={deadline} />
                )}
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
