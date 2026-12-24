import { updateTask } from '../src/optimistic'
import { MobileDock, Running } from '../src/mobile-dock'
import { Segments } from '../src/ui'
import { PickerField } from '../src/picker-field'

import { useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { router } from 'expo-router'
import { api } from '../src/session'
import {
  Screen,
  Card,
  GroupRow,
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

function CalendarView() {
  const c = useTheme()
  const [date, choose] = useState(() => new Date())
  const [task, select] = useState<{ id: string; updatedAt: number }>()
  const [clock, setTime] = useState('09:00')
  const { data, error, pending, mutate, reload, offline } = useResource(
    'board',
    api!.board,
  )
  const [mode, setMode] = useState('Month')
  const days = monthGrid(date).filter(
    (day) =>
      mode === 'Month' ||
      (mode === 'Week' &&
        day >=
          new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate() - ((date.getDay() + 6) % 7),
          ) &&
        day <
          new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate() + 7 - ((date.getDay() + 6) % 7),
          )),
  )
  function move(by: number) {
    if (!by) return choose(new Date())
    if (mode === 'Month') return choose(shiftMonth(date, by))
    const next = new Date(date)
    next.setDate(date.getDate() + by * (mode === 'Day' ? 1 : 7))
    choose(next)
  }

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
    <Screen
      title="Calendar"
      subtitle={date.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      })}
      right={<Running board={data} />}
      footer={<MobileDock selected="Calendar" />}
    >
      <Segments
        options={['Month', 'Week', 'Day']}
        value={mode}
        change={setMode}
      />
      <Card>
        <Heading>
          {date.toLocaleDateString(undefined, {
            month: 'long',
            year: 'numeric',
          })}
        </Heading>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {['Previous', 'Today', 'Next'].map((label, i) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              onPress={() => move(i - 1)}
              style={{ padding: 12, minHeight: 48 }}
            >
              <Body>{label}</Body>
            </Pressable>
          ))}
        </View>
        {mode !== 'Day' && (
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
                    minHeight: 42,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 28,
                    backgroundColor: selected ? c.primary : 'transparent',
                    borderWidth: 1,
                    borderColor: selected ? c.primary : 'transparent',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'InterMedium',
                      color: selected
                        ? c.background
                        : day.getMonth() === date.getMonth()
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
                      backgroundColor: marked.has(id)
                        ? selected
                          ? c.background
                          : c.primary
                        : 'transparent',
                    }}
                  />
                </Pressable>
              )
            })}
          </View>
        )}
      </Card>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Heading>
          {date.toLocaleDateString(undefined, {
            weekday: 'long',
            day: 'numeric',
          })}
        </Heading>
        <Body>{planned.length} tasks</Body>
      </View>
      {error ? (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Reload" onPress={reload} />
        </>
      ) : null}
      {data && !planned.length && <Body>No scheduled tasks</Body>}
      {!!planned.length && (
        <Card>
          {planned.map((t, index) => (
            <GroupRow key={t.id} first={index === 0}>
              <Heading>{t.title}</Heading>
              <Body>
                {data?.workspaces.find((w) => w.id === t.workspaceId)?.name} ·{' '}
                {t.status.replace('_', ' ').toLowerCase()}
              </Body>
              <Body>
                {time(new Date(t.startDate!))} –{' '}
                {time(new Date(t.startDate! + t.plannedDurationSeconds * 1000))}
              </Body>
              {t.status === 'TODO' && (
                <Action title="Reschedule" onPress={() => select(t)} />
              )}
            </GroupRow>
          ))}
        </Card>
      )}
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
                await mutate(
                  (token) =>
                    api!.schedule(
                      token,
                      task.id,
                      when.getTime(),
                      task.updatedAt,
                    ),
                  updateTask(task.id, { startDate: when.getTime() }),
                )
              )
                select(undefined)
            }}
          />
          <Action title="Cancel" onPress={() => select(undefined)} />
        </Card>
      )}
      <Action
        title="Session log"
        onPress={() =>
          router.push({ pathname: '/sessions', params: { date: key } })
        }
      />
    </Screen>
  )
}
export default CalendarView
