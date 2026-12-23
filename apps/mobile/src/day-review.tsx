import { useState } from 'react'
import { Pressable, View, Text } from 'react-native'
import {
  Action,
  Body,
  Card,
  Heading,
  Screen,
  MetricGrid,
  Feedback,
  usePalette,
} from './ui'
import { api, useSession } from './session'
import type { Review } from './api'
import { s } from './home-style'
export function DayReview({
  day,
  done,
  offline,
  pending,
  error,
  mutate,
  reload,
}: {
  day: Review
  done: () => void
  offline: boolean
  pending: boolean
  error: string
  reload: () => void
  mutate: (fn: (token: string) => Promise<unknown>) => Promise<boolean>
}) {
  const [habits, set] = useState(day.habits ?? [])
  const [summary, finish] = useState(!habits.length)
  const c = usePalette()
  const { load } = useSession()
  if (summary)
    return (
      <Screen title="Today’s summary">
        <MetricGrid
          items={[
            ['Focused', Math.floor(day.seconds / 60) + ' min'],
            ['Sessions', String(day.sessions)],
          ]}
        />
        <Card>
          <Heading>{day.completed.length} completed tasks</Heading>
          {day.completed.map((name, i) => (
            <Body key={i}>{name}</Body>
          ))}
        </Card>
        <Action title="Done" onPress={done} />
      </Screen>
    )
  return (
    <Screen
      title="Daily habit check-in"
      subtitle="Check what you accomplished today."
    >
      {Array.from(new Set(habits.map((h) => h.group))).map((group) => (
        <Card key={group}>
          <Heading>
            {group === 'reduce'
              ? 'Habits to reduce'
              : group === 'develop'
                ? 'Habits to develop'
                : 'Existing habits'}
          </Heading>
          {habits
            .filter((h) => h.group === group)
            .map((h) => (
              <Pressable
                key={h.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: h.checked }}
                disabled={pending || offline}
                style={[s.row, { minHeight: 48, gap: 12 }]}
                onPress={() =>
                  set((old) =>
                    old.map((item) =>
                      item.id === h.id
                        ? { ...item, checked: !item.checked }
                        : item,
                    ),
                  )
                }
              >
                <View
                  style={{
                    width: 26,
                    height: 26,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 13,
                    borderWidth: 1,
                    borderColor: c.accent,
                    backgroundColor: h.checked ? c.accent : c.raise,
                  }}
                >
                  <Text style={{ color: c.on }}>{h.checked ? '✓' : ''}</Text>
                </View>
                <Text style={[s.label, { flex: 1, color: c.ink }]}>
                  {h.name}
                </Text>
                <Body>{h.count} days</Body>
              </Pressable>
            ))}
        </Card>
      ))}
      {!!error && <Feedback kind="error" message={error} />}
      {offline && <Action title="Refresh" onPress={reload} />}
      <Action
        title="Save and view summary"
        busy={pending}
        disabled={offline}
        onPress={async () => {
          if (
            await mutate((token) =>
              api!.habits(
                token,
                day.day,
                habits.filter((h) => h.checked).map((h) => h.id),
              ),
            )
          ) {
            finish(true)
            void load().catch(() => {})
          }
        }}
      />
    </Screen>
  )
}
