import { useState } from 'react'
import { View, Pressable, Text } from 'react-native'
import {
  formatMinutes,
  type ComparisonMode,
  type AnalyticsData,
} from '../../../Frontend/src/components/Ui/analytics-data'
import { Body, useTheme } from './ui'
import { Grid } from './heatmaps'
import { dayKey } from './calendar'

type Props = { data: AnalyticsData; mode: ComparisonMode }
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export function Trends({ data, mode }: Props) {
  const c = useTheme()
  const [selected, select] = useState<string>()
  const today = mode === 'today'
  const points = (today ? data.daySeries : data.weekSeries) ?? []
  const max = Math.max(0, ...points.flatMap((p) => [p.current, p.previous]))
  if (!max) return <Body>No focus sessions in either period.</Body>
  const previous = today ? 'Yesterday' : 'Last week',
    current = today ? 'Today' : 'This week'
  const describe = (p: (typeof points)[number]) =>
    p.label +
    ' · ' +
    previous +
    ' ' +
    formatMinutes(p.previous) +
    ' · ' +
    current +
    ' ' +
    formatMinutes(p.current)
  const active = points.find((p) => p.label === selected)
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 18, flexWrap: 'wrap' }}>
        {[previous, current].map((label, i) => (
          <View
            key={label}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
          >
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 3,
                backgroundColor: i ? c.primary : c.border,
              }}
            />
            <Body>{label}</Body>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {points.map((p) => (
          <Pressable
            key={p.label}
            accessibilityRole="button"
            accessibilityLabel={describe(p)}
            accessibilityState={{ selected: p === active }}
            onPress={() => select(p === active ? undefined : p.label)}
            style={{ flex: 1, alignItems: 'center', gap: 6 }}
          >
            <View
              style={{
                height: 126,
                width: '100%',
                flexDirection: 'row',
                alignItems: 'flex-end',
                gap: 2,
                justifyContent: 'center',
                borderBottomWidth: 1,
                borderColor: c.border,
                backgroundColor: p === active ? c.surface : 'transparent',
              }}
            >
              {[p.previous, p.current].map((v, i) => (
                <View
                  key={i}
                  style={{
                    width: '31%',
                    borderTopLeftRadius: 4,
                    borderTopRightRadius: 4,
                    backgroundColor: i ? c.primary : c.border,
                    height: (120 * v) / max,
                  }}
                />
              ))}
            </View>
            <Text style={{ fontSize: 14, color: c['text-primary'] }}>
              {p.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <Body>
        {active
          ? describe(active)
          : 'Peak ' +
            formatMinutes(max) +
            ' · Tap a ' +
            (today ? 'time slot' : 'day') +
            ' to compare.'}
      </Body>
    </>
  )
}

export function FocusGrid({ data, mode }: Props) {
  const daily = mode === 'today'
  const now = new Date(data.generatedAt || Date.now())
  const monday = new Date(now)
  monday.setHours(0, 0, 0, 0)
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7))
  const values = new Map<string, number>()
  if (daily)
    for (const cell of data.hourlyHeatmap ?? [])
      values.set(cell.date + '/' + cell.hour, cell.minutes)
  else
    for (const cell of data.heatmap ?? []) values.set(cell.date, cell.minutes)
  if (!values.size) return <Body>No focus history available.</Body>
  const columns = Array.from({ length: daily ? 24 : 12 }, (_, i) => {
    const start = new Date(monday)
    if (daily) start.setHours(i)
    else start.setDate(start.getDate() + (i - 11) * 7)
    const hour = String(i).padStart(2, '0')
    return {
      title: daily
        ? hour
        : start.getDate() <= 7
          ? start.toLocaleDateString(undefined, { month: 'short' })
          : '',
      cells: days.map((_, j) => {
        const date = new Date(start)
        date.setDate(start.getDate() + j)
        if (date > now) return null
        const key = dayKey(date)
        const minutes = values.get(key + (daily ? '/' + i : '')) ?? 0
        return {
          label:
            key +
            (daily ? ' · ' + hour + ':00' : '') +
            ' · ' +
            formatMinutes(minutes),
          intensity: minutes,
        }
      }),
    }
  })
  const minutes = columns.flatMap((col) =>
    col.cells.map((cell) => cell?.intensity ?? 0),
  )
  const max = Math.max(1, ...minutes)
  for (const col of columns)
    for (const cell of col.cells) if (cell) cell.intensity /= max
  return (
    <>
      <Body>
        {minutes.filter((n) => n > 0).length} active {daily ? 'hours' : 'days'}{' '}
        · {formatMinutes(minutes.reduce((a, b) => a + b, 0))} focused{' '}
        {daily ? 'this week' : 'in 12 weeks'}
      </Body>
      <Grid columns={columns} rows={days} />
    </>
  )
}
