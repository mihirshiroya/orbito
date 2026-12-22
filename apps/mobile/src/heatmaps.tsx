import { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { Body, Card, Heading, useTheme, Action } from './ui'
import { useResource } from './resource'
import { api } from './session'

type Day = { date: string; minutes: number; completed: number; value: number }
type Cell = { label: string; intensity: number }
const side = 32
export function Grid({
  columns,
  rows,
}: {
  columns: { title: string; cells: (Cell | null)[] }[]
  rows: string[]
}) {
  const theme = useTheme()
  const [selected, select] = useState<string>()
  return (
    <>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ paddingTop: side, paddingRight: 4 }}>
          {rows.map((row) => (
            <View key={row} style={{ height: side, justifyContent: 'center' }}>
              <Body>{row}</Body>
            </View>
          ))}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          {columns.map(({ title, cells }, i) => (
            <View key={i}>
              <View style={{ height: side, justifyContent: 'center' }}>
                <Body>{title}</Body>
              </View>
              {cells.map((cell, j) =>
                cell ? (
                  <Pressable
                    key={j}
                    accessibilityRole="button"
                    accessibilityLabel={cell.label}
                    accessibilityState={{ selected: selected === cell.label }}
                    onPress={() => select(cell.label)}
                    style={{
                      width: side,
                      height: side,
                      padding: 3,
                      borderWidth: 2,
                      borderRadius: 7,
                      borderColor:
                        selected === cell.label
                          ? theme['text-primary']
                          : 'transparent',
                    }}
                  >
                    <View
                      style={{
                        flex: 1,
                        borderRadius: 4,
                        backgroundColor: cell.intensity
                          ? theme.primary
                          : theme.border,
                        opacity: cell.intensity
                          ? 0.25 + 0.75 * Math.min(1, cell.intensity)
                          : 0.5,
                      }}
                    />
                  </Pressable>
                ) : (
                  <View key={j} style={{ height: side, width: side }} />
                ),
              )}
            </View>
          ))}
        </ScrollView>
      </View>
      <Body>
        {selected ?? 'Darker cells show more activity. Tap for details.'}
      </Body>
    </>
  )
}
export function Heatmaps({ days }: { days: Day[] }) {
  const { data, error, reload } = useResource('dashboard', api!.dashboard)
  const hours = data?.hourlyHeatmap ?? []
  const offset = days.length
    ? (new Date(days[0].date + 'T12:00:00').getDay() + 6) % 7
    : 0
  const weeks = Array.from(
    { length: Math.ceil((days.length + offset) / 7) },
    (_, week) => {
      const slice = Array.from(
        { length: 7 },
        (_, d) => days[week * 7 + d - offset],
      )
      const first = slice.find((d) => d?.date.endsWith('-01'))
      return {
        title: first ? first.date.slice(5, 7) : '',
        cells: slice.map((d) =>
          d
            ? {
                label:
                  d.date +
                  ' · ' +
                  d.minutes +
                  ' min · ' +
                  d.completed +
                  ' completed',
                intensity: d.value / 4,
              }
            : null,
        ),
      }
    },
  )
  const columns = Array.from({ length: 24 }, (_, hour) => ({
    title: String(hour).padStart(2, '0'),
    cells: hours
      .filter((h) => h.hour === hour)
      .map((h) => ({
        label:
          h.date +
          ' · ' +
          String(hour).padStart(2, '0') +
          ':00 · ' +
          Math.round(h.minutes) +
          ' min',
        intensity: h.minutes / 60,
      })),
  }))
  return (
    <>
      <Card>
        <Heading>Activity this year</Heading>
        {days.length ? (
          <Grid
            columns={weeks}
            rows={['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']}
          />
        ) : (
          <Body>No activity yet</Body>
        )}
      </Card>
      <Card>
        <Heading>Focus by hour this week</Heading>
        {error ? (
          <>
            <Body>{error}</Body>
            <Action title="Retry" onPress={reload} />
          </>
        ) : null}
        {hours.length ? (
          <Grid
            columns={columns}
            rows={hours.filter((h) => h.hour === 0).map((h) => h.date.slice(5))}
          />
        ) : (
          !error && <Body>Loading hourly focus…</Body>
        )}
      </Card>
    </>
  )
}
