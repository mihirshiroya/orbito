import { useBoardRefresh } from '../src/monitor'
import { timerGuard } from '../src/api'
import { transition } from '../src/optimistic'
import { useState, useEffect } from 'react'
import { Text, View } from 'react-native'
import Svg, { SvgXml, Circle } from 'react-native-svg'
import { router } from 'expo-router'
import { api } from '../src/session'
import { useResource } from '../src/resource'
import {
  Action,
  Card,
  Body,
  Feedback,
  Heading,
  Screen,
  usePalette,
} from '../src/ui'
import { s } from '../src/home-style'
import { timerMascot } from '../src/home-mascot'
import { back } from '../src/mobile-dock'
const duration = (n: number) =>
  Math.floor(n / 60) + 'm ' + Math.floor(n % 60) + 's'
export default function Timer() {
  const { data, reload, error, pending, offline, mutate } = useResource(
    'board',
    api!.board,
  )
  const c = usePalette()
  useBoardRefresh(reload)
  const [now, tick] = useState(Date.now)
  const session = data?.activeSession
  useEffect(() => {
    if (!session) return
    const id = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(id)
  }, [session])
  const task = data?.tasks.find((t) => t.id === session?.taskId)
  const spent =
    task && session
      ? task.spentSeconds +
        Math.max(
          0,
          Math.floor((now - session.startedAt) / 1000) -
            session.committedSeconds,
        )
      : 0
  const planned = task?.plannedDurationSeconds ?? 0
  const remaining = planned ? planned - spent : spent
  const seconds = Math.abs(remaining)
  const held = data?.tasks.filter((t) => t.status === 'ON_HOLD') ?? []
  return (
    <Screen title="Focus timer" back={back}>
      {error ? (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Retry" onPress={reload} />
        </>
      ) : !data ? (
        <Feedback kind="loading" message="Loading timer…" />
      ) : null}
      {data && (
        <>
          <View style={{ alignItems: 'center', gap: 8, paddingVertical: 12 }}>
            <Body>
              {data.workspaces.find((w) => w.id === task?.workspaceId)?.name}
            </Body>
            <Heading>{task?.title ?? 'No active task'}</Heading>
            <View
              style={{
                backgroundColor: c.bg,
                borderRadius: 160,
                width: '88%',
                maxWidth: 320,
                aspectRatio: 1,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Svg
                width="100%"
                height="100%"
                viewBox="0 0 300 300"
                style={{ position: 'absolute' }}
              >
                <Circle
                  cx={150}
                  cy={150}
                  r={144}
                  fill="none"
                  stroke={c.line}
                  strokeWidth={7}
                />
                <Circle
                  cx={150}
                  cy={150}
                  r={144}
                  fill="none"
                  stroke={c.accent}
                  strokeWidth={7}
                  strokeLinecap="round"
                  transform="rotate(-90 150 150)"
                  strokeDasharray={[Math.PI * 288, Math.PI * 288]}
                  strokeDashoffset={
                    Math.PI *
                    288 *
                    (1 - (planned ? Math.min(1, spent / planned) : 0))
                  }
                />
              </Svg>
              <SvgXml xml={timerMascot} width={64} height={64} />
              <Body>{task ? 'Focus' : 'Standby'}</Body>
              <Text
                adjustsFontSizeToFit
                numberOfLines={1}
                style={{
                  fontFamily: 'EntryDisplay',
                  color: c.ink,
                  fontSize: 54,
                  letterSpacing: -2,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {remaining < 0 ? '+' : ''}
                {String(Math.floor(seconds / 60)).padStart(2, '0')}:
                {String(seconds % 60).padStart(2, '0')}
              </Text>
            </View>
            {task && (
              <Body>
                {duration(spent)} spent · {duration(planned)} planned
              </Body>
            )}
          </View>
          {task && (
            <Action
              title="Pause"
              disabled={offline || pending}
              onPress={() =>
                mutate(
                  (t) =>
                    api!.taskAction(t, task.id, 'hold', timerGuard(data, task)),
                  transition(task.id, 'hold'),
                )
              }
            />
          )}
          {task ? (
            <Action
              title="Task details"
              onPress={() =>
                router.push({
                  pathname: '/details',
                  params: { taskId: task.id },
                })
              }
            />
          ) : (
            <Action
              title="Open board"
              onPress={() => router.navigate('/kanban')}
            />
          )}
          <Heading>On hold · {held.length}</Heading>
          {held.map((t) => (
            <Card key={t.id}>
              <View style={s.between}>
                <View style={{ flex: 1 }}>
                  <Heading>{t.title}</Heading>
                  <Body>
                    {duration(
                      Math.max(0, t.plannedDurationSeconds - t.spentSeconds),
                    )}{' '}
                    left
                  </Body>
                </View>
                <Action
                  title="Resume"
                  disabled={!!session || offline || pending || !data.dayActive}
                  onPress={() =>
                    mutate(
                      (token) =>
                        api!.taskAction(
                          token,
                          t.id,
                          'start',
                          timerGuard(data, t),
                        ),
                      transition(t.id, 'start'),
                    )
                  }
                />
              </View>
            </Card>
          ))}
          {!!held.length && !!session && (
            <Body>Pause the current task to resume another.</Body>
          )}
        </>
      )}
    </Screen>
  )
}
