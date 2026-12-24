import { useCallback, useState } from 'react'
import { View, Text } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { s } from '../src/home-style'
import {
  Action,
  Body,
  Card,
  Feedback,
  Heading,
  MetricGrid,
  Screen,
  usePalette,
} from '../src/ui'
import { api } from '../src/session'
import { useResource } from '../src/resource'
import { dayKey } from '../src/calendar'
import { back } from '../src/mobile-dock'
const time = (date: Date) =>
  date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
function History({ date }: { date: Date }) {
  const c = usePalette()
  const clock = (n: number) =>
    [Math.floor(n / 3600), Math.floor(n / 60) % 60, Math.floor(n) % 60]
      .map((x) => String(x).padStart(2, '0'))
      .join(':')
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
  const timeline = data.sessions
    .map((item) => ({ ...item, start: Date.parse(item.start) }))
    .filter((item) => Number.isFinite(item.start))
  const groups = Array.from(
    new Set(timeline.map((t) => t.taskName)),
    (name) => ({ name, items: timeline.filter((t) => t.taskName === name) }),
  )
  const begin = Math.min(...timeline.map((t) => t.start))
  const end = Math.max(
    begin + 60000,
    ...timeline.map((t) => t.start + t.durationSeconds * 1000),
  )
  const total = data.sessions.reduce((sum, s) => sum + s.durationSeconds, 0)
  return (
    <>
      {!!error && <Feedback kind="error" message={error} />}
      <View
        style={{
          backgroundColor: c.accent,
          padding: 20,
          borderRadius: 19,
          gap: 10,
        }}
      >
        <View style={s.between}>
          <Text style={[s.label, { color: c.on }]}>Daily goal</Text>
          <Text style={[s.title, { color: c.on }]}>
            {data.goalSeconds
              ? Math.round((total * 100) / data.goalSeconds) + '%'
              : '—'}
          </Text>
        </View>
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          style={{
            fontFamily: 'EntryDisplay',
            color: c.on,
            fontSize: 46,
            fontVariant: ['tabular-nums'],
          }}
        >
          {clock(total)}
        </Text>
        <Text style={[s.label, { color: c.on }]}>
          of {clock(data.goalSeconds)}
        </Text>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Daily focus goal"
          style={{
            height: 12,
            backgroundColor: '#0002',
            borderRadius: 12,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              backgroundColor: c.on,
              width: ((data.goalSeconds
                ? Math.min(100, (100 * total) / data.goalSeconds)
                : 0) + '%') as `${number}%`,
              flex: 1,
              borderRadius: 12,
            }}
          />
        </View>
      </View>
      <MetricGrid
        items={[
          ['Focus sessions', String(data.sessions.length)],
          ['Tasks worked on', String(groups.length)],
        ]}
      />
      {!!groups.length && (
        <Card>
          <View style={s.between}>
            <Heading>Timeline</Heading>
            <Body>Grouped by task</Body>
          </View>
          <View style={s.between}>
            <Body>{time(new Date(begin))}</Body>
            <Body>{time(new Date(end))}</Body>
          </View>
          {groups.map(({ name, items }, i) => (
            <View key={name} style={{ gap: 6 }}>
              <Text numberOfLines={1} style={[s.label, { color: c.ink }]}>
                {name}
              </Text>
              <View
                style={{
                  height: 20,
                  backgroundColor: c.raise,
                  borderRadius: 10,
                  overflow: 'hidden',
                }}
              >
                {items.map((item) => (
                  <View
                    key={item.id}
                    accessibilityLabel={
                      Math.ceil(item.durationSeconds / 60) + ' minutes'
                    }
                    style={{
                      position: 'absolute',
                      left: `${(100 * (item.start - begin)) / (end - begin)}%`,
                      width: `${(100 * item.durationSeconds * 1000) / (end - begin)}%`,
                      minWidth: 3,
                      borderRadius: 10,
                      height: 20,
                      backgroundColor: ['#ff955e', '#b89aff', '#69aaff'][i % 3],
                    }}
                  />
                ))}
              </View>
            </View>
          ))}
        </Card>
      )}
      <Heading>Sessions</Heading>
      {!data.sessions.length && <Body>No sessions recorded</Body>}
      {data.sessions.map((s) => (
        <Card key={s.id}>
          <Heading>{s.taskName}</Heading>
          <Body>
            {s.workspaceName} · {Math.floor(s.durationSeconds / 60)}m{' '}
            {s.durationSeconds % 60}s
          </Body>
          <Body>
            {time(new Date(s.start))} –{' '}
            {s.running ? 'Running' : time(new Date(s.end))}
          </Body>
        </Card>
      ))}
    </>
  )
}

export default function Sessions() {
  const params = useLocalSearchParams<{ date?: string }>()
  const [date, set] = useState(() => {
    const d = new Date(params.date + 'T12:00')
    return isNaN(d.getTime()) ? new Date() : d
  })
  function move(n: number) {
    const next = new Date(date)
    next.setDate(date.getDate() + n)
    set(next)
  }
  return (
    <Screen
      title="Session log"
      back={back}
      subtitle={date.toLocaleDateString(undefined, {
        month: 'long',
        day: 'numeric',
        weekday: 'long',
      })}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Action title="Previous" onPress={() => move(-1)} />
        <Action title="Today" onPress={() => set(new Date())} />
        <Action title="Next" onPress={() => move(1)} />
      </View>
      <History key={dayKey(date)} date={date} />
    </Screen>
  )
}
