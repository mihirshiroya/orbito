import { PickerField } from '../src/picker-field'
import { Progress } from '../src/progress'
import { useCallback, useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { router } from 'expo-router'
import { api } from '../src/session'
import {
  Screen,
  Card,
  Heading,
  Body,
  Action,
  Feedback,
  useTheme,
} from '../src/ui'
import { useResource } from '../src/resource'
import { dayKey, monthGrid, scheduled, shiftMonth } from '../src/calendar'

const time = (date: Date) =>
  date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

function History({ date }: { date: Date }) {
  const get = useCallback(
    (token: string) =>
      api!.sessions(token, dayKey(date), date.getTimezoneOffset()),
    [date],
  )
  const { data, error, reload } = useResource('sessions:' + dayKey(date), get)

  if (error && !data)
    return (
      <>
        <Feedback kind="error" message={error} />
        <Action title="Retry sessions" onPress={reload} />
      </>
    )
  if (!data) return <Feedback kind="loading" message="Loading sessions…" />
  const total = data.sessions.reduce((sum, s) => sum + s.durationSeconds, 0)
  return (
    <Card>
      <Heading>Session history</Heading>
      {error ? <Body>{error}</Body> : null}
      <Body>
        {Math.floor(total / 60)} min of {Math.floor(data.goalSeconds / 60)} min
      </Body>
      <Progress
        label="Daily focus goal"
        value={(100 * total) / Math.max(1, data.goalSeconds)}
      />
      {!data.sessions.length && <Body>No sessions recorded</Body>}
      {data.sessions.map((s) => (
        <View key={s.id}>
          <Body>
            {s.taskName} · {Math.floor(s.durationSeconds / 60)}m{' '}
            {s.durationSeconds % 60}s
          </Body>
          <Body>
            {time(new Date(s.start))} –{' '}
            {s.running ? 'Running' : time(new Date(s.end))}
          </Body>
        </View>
      ))}
    </Card>
  )
}

function CalendarView() {
  const c = useTheme()
  const [date, choose] = useState(() => new Date())
  const [task, select] = useState<{ id: string; updatedAt: number }>()
  const [clock, setTime] = useState('09:00')
  const { data, error, pending, mutate, reload, offline } = useResource(
    'board',
    api!.board,
  )
  const days = monthGrid(date)
  const key = dayKey(date)
  const marked = useMemo(
    () =>
      new Set(
        data?.tasks.flatMap((t) =>
          t.startDate === null ? [] : [dayKey(new Date(t.startDate))],
        ),
      ),
    [data],
  )
  const planned = (data?.tasks ?? [])
    .filter((t) => scheduled(date, t))
    .sort((a, b) => a.startDate! - b.startDate!)
  const when = new Date(key + 'T' + clock + ':00')
  const valid =
    /^([01]\d|2[0-3]):[0-5]\d$/.test(clock) &&
    when.getHours() === Number(clock.slice(0, 2))
  return (
    <>
      <Action
        title="Overview"
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace('/overview')
        }
      />
      <Heading>
        {date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
      </Heading>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {['Previous', 'Today', 'Next'].map((label, i) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            onPress={() =>
              choose(i === 1 ? new Date() : shiftMonth(date, i - 1))
            }
            style={{ padding: 12, minHeight: 48 }}
          >
            <Body>{label}</Body>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Text
            key={i}
            style={{
              width: '14.28%',
              textAlign: 'center',
              color: c['text-secondary'],
            }}
          >
            {d}
          </Text>
        ))}
        {days.map((day) => {
          const id = dayKey(day),
            selected = id === key
          return (
            <Pressable
              key={id}
              accessibilityLabel={day.toDateString()}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => choose(day)}
              style={{
                width: '14.28%',
                minHeight: 48,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 8,
                backgroundColor: selected ? c.surface : 'transparent',
                borderWidth: 1,
                borderColor: selected ? c.primary : 'transparent',
              }}
            >
              <Text
                style={{
                  fontFamily: 'InterMedium',
                  color:
                    day.getMonth() === date.getMonth()
                      ? c['text-primary']
                      : c['text-secondary'],
                }}
              >
                {day.getDate()}
              </Text>
              <View
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: marked.has(id) ? c.primary : 'transparent',
                }}
              />
            </Pressable>
          )
        })}
      </View>
      <Heading>{date.toDateString()}</Heading>
      {error ? (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Reload" onPress={reload} />
        </>
      ) : null}
      {data && !planned.length && <Body>No scheduled tasks</Body>}
      {planned.map((t) => (
        <Card key={t.id}>
          <Body>{t.title}</Body>
          <Body>
            {time(new Date(t.startDate!))} –{' '}
            {time(new Date(t.startDate! + t.plannedDurationSeconds * 1000))}
          </Body>
          {t.status === 'TODO' && (
            <Action title="Reschedule" onPress={() => select(t)} />
          )}
        </Card>
      ))}
      {data?.tasks
        .filter((t) => t.startDate === null && t.status === 'TODO')
        .map((t) => (
          <Action
            key={t.id}
            title={'Schedule ' + t.title}
            onPress={() => select(t)}
          />
        ))}
      {!!task && (
        <Card>
          <Body>
            {data?.tasks.find((t) => t.id === task.id)?.title} · {key}
          </Body>
          <PickerField
            mode="time"
            required
            label="Start time"
            value={clock}
            onChange={setTime}
          />
          <Action
            title="Save schedule"
            disabled={!valid || offline}
            busy={pending}
            onPress={async () => {
              if (
                await mutate((token) =>
                  api!.schedule(token, task.id, when.getTime(), task.updatedAt),
                )
              )
                select(undefined)
            }}
          />
          <Action title="Cancel" onPress={() => select(undefined)} />
        </Card>
      )}
      <History key={key} date={date} />
    </>
  )
}
export default function Calendar() {
  return (
    <Screen>
      <CalendarView />
    </Screen>
  )
}
