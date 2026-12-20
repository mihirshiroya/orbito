import { Heatmaps } from '../src/heatmaps'
import { useCallback, useState } from 'react'
import { Pressable, View } from 'react-native'
import { router } from 'expo-router'
import { api } from '../src/session'
import { useResource } from '../src/resource'
import { dayKey, shiftMonth, monthGrid } from '../src/calendar'
import {
  Screen,
  Card,
  Action,
  Heading,
  Body,
  Feedback,
  useTheme,
} from '../src/ui'

export default function Reports() {
  const [date, setDate] = useState(() => new Date())
  const month = dayKey(date).slice(0, 7)
  const get = useCallback((token: string) => api!.report(token, month), [month])
  const { data, error, reload } = useResource('report:' + month, get)
  const theme = useTheme()
  const selected = data?.monthly.days.find((day) => day.date === dayKey(date))
  const peak = Math.max(
    1,
    ...(data?.monthly.days.map((d) => d.focusMinutes) ?? []),
  )
  return (
    <Screen>
      <Action
        title="Back to overview"
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace('/overview')
        }
      />
      <Heading>Focus and productivity</Heading>
      <Card>
        <Heading>
          {date.toLocaleDateString(undefined, {
            month: 'long',
            year: 'numeric',
          })}
        </Heading>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
          }}
        >
          <Action
            title="Previous month"
            onPress={() => setDate(shiftMonth(date, -1))}
          />
          <Action
            title="Next month"
            disabled={month >= dayKey(new Date()).slice(0, 7)}
            onPress={() => setDate(shiftMonth(date, 1))}
          />
        </View>
        {error ? (
          <>
            <Feedback kind="error" message={error} />
            <Action title="Retry" onPress={reload} />
          </>
        ) : !data ? (
          <Feedback kind="loading" message="Loading report…" />
        ) : null}
        {data && (
          <>
            <Heading>
              {data.focusMonth.totalMinutes} min · {data.monthly.totalCompleted}{' '}
              completed
            </Heading>
            <Body>Previous month · {data.focusMonth.prevTotalMinutes} min</Body>
            <Body>
              Daily average · {data.focusMonth.avgMinutesPerDay} min ·{' '}
              {data.monthly.avgTasksPerDay} tasks
            </Body>
            <Body>Focus by day · Monday to Sunday</Body>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {monthGrid(date).map((day) => {
                const key = dayKey(day)
                const cell = data.monthly.days.find((d) => d.date === key)
                if (!cell) return <View key={key} style={{ width: '14.28%' }} />
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: key === dayKey(date) }}
                    accessibilityLabel={
                      key +
                      ', ' +
                      cell.focusMinutes +
                      ' minutes, ' +
                      cell.completed +
                      ' completed'
                    }
                    onPress={() => setDate(day)}
                    style={{
                      width: '14.28%',
                      minHeight: 44,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 6,
                      borderWidth: 2,
                      borderColor:
                        key === dayKey(date) ? theme.primary : 'transparent',
                    }}
                  >
                    <Body>{day.getDate()}</Body>
                    <View
                      style={{
                        height: 6,
                        width: '80%',
                        borderRadius: 3,
                        backgroundColor: theme.primary,
                        opacity: cell.focusMinutes
                          ? 0.3 + (0.7 * cell.focusMinutes) / peak
                          : 0.06,
                      }}
                    />
                  </Pressable>
                )
              })}
            </View>
            {selected && (
              <Body>
                {selected.date} · {selected.focusMinutes} min ·{' '}
                {selected.completed} completed
              </Body>
            )}
          </>
        )}
      </Card>
      {data && (
        <>
          <Heatmaps days={data.heatmap ?? []} />
          <Card>
            <Heading>Last 30 days</Heading>
            <Body>
              {data.focus30.totalMinutes} min compared with{' '}
              {data.focus30.prevTotalMinutes} min in the preceding 30 days
            </Body>
          </Card>
          <Card>
            <Heading>All time</Heading>
            <Body>
              {data.totalFocusHours} hours focused · {data.stats.totalCompleted}{' '}
              tasks completed
            </Body>
            <Body>Current streak · {data.stats.currentStreak} days</Body>
            <Body>Longest streak · {data.stats.longestStreak} days</Body>
            <Body>
              Longest session ·{' '}
              {Math.floor(data.stats.longestSessionSeconds / 60)} min
            </Body>
          </Card>
          <Card>
            <Heading>Projects</Heading>
            {data.projects.length === 0 && <Body>No projects yet</Body>}
            {data.projects.map((p) => (
              <Body key={p.id}>
                {p.name} · {p.done}/{p.total} completed
              </Body>
            ))}
          </Card>
          <Card>
            <Heading>Achievements</Heading>
            {data.achievements.map((a) => (
              <View key={a.id}>
                <Body>
                  {a.title} ·{' '}
                  {a.unlocked
                    ? 'Unlocked'
                    : a.progress + '% of ' + a.requiredHours + ' hours'}
                </Body>
                <View
                  style={{
                    height: 6,
                    backgroundColor: theme.border,
                    borderRadius: 3,
                  }}
                >
                  <View
                    style={{
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: theme.primary,
                      width: `${a.progress}%`,
                    }}
                  />
                </View>
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  )
}
