import { useState } from 'react'
import { View, Pressable, Text } from 'react-native'
import Svg, { Path, Circle } from 'react-native-svg'
import {
  formatMinutes,
  type ComparisonMode,
  type AnalyticsData,
} from '../../../Frontend/src/components/Ui/analytics-data'
import { dayKey } from './calendar'
import { s, type Palette } from './home-style'

type Props = { data: AnalyticsData; mode: ComparisonMode; c: Palette }
export function Trends({ data, mode, c }: Props) {
  const [selected, select] = useState<number>()
  const daily = mode === 'today'
  const points = daily ? data.daySeries : data.weekSeries
  const previous = daily ? 'Yesterday' : 'Last week',
    current = daily ? 'Today' : 'This week'
  // The reference compares accumulated minutes today and individual days this week.
  let total = 0,
    prior = 0
  const values = points.map((p) => {
    total += p.current
    prior += p.previous
    return daily ? { ...p, current: total, previous: prior } : p
  })
  const max = Math.max(0, ...values.flatMap((p) => [p.current, p.previous]))
  const x = (i: number) => 6 + (328 * i) / Math.max(values.length - 1, 1)
  const y = (v: number) => 122 - (100 * v) / Math.max(1, max)
  const line = (key: 'current' | 'previous') =>
    values.map((p, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(p[key])).join(' ')
  const index = selected ?? values.length - 1
  const describe = (i: number) =>
    points[i].label +
    ' · ' +
    previous +
    ' ' +
    formatMinutes(points[i].previous) +
    ' · ' +
    current +
    ' ' +
    formatMinutes(points[i].current)
  return (
    <View style={[s.card, { backgroundColor: c.card }]}>
      <View style={[s.between, { flexWrap: 'wrap' }]}>
        <Text accessibilityRole="header" style={[s.title, { color: c.ink }]}>
          Focus trend
        </Text>
        <View style={s.row}>
          {[current, previous].map((name, i) => (
            <View key={name} style={s.row}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: i ? c.muted : c.accent,
                }}
              />
              <Text style={[s.small, { color: c.muted }]}>{name}</Text>
            </View>
          ))}
        </View>
      </View>
      {!max ? (
        <Text style={[s.small, { color: c.muted }]}>
          No focus sessions in either period.
        </Text>
      ) : (
        <>
          <View style={{ aspectRatio: 340 / 130 }}>
            <Svg width="100%" height="100%" viewBox="0 0 340 130">
              {[32, 65, 98].map((h) => (
                <Path
                  key={h}
                  d={'M6 ' + h + 'H334'}
                  stroke={c.line}
                  strokeDasharray="3 5"
                />
              ))}
              <Path
                d={line('current') + 'L' + x(values.length - 1) + ' 122L6 122Z'}
                fill={c.accent}
                opacity={0.16}
              />
              <Path
                d={line('previous')}
                fill="none"
                stroke={c.muted}
                strokeWidth={2}
                strokeDasharray="4 5"
                strokeLinecap="round"
              />
              <Path
                d={line('current')}
                fill="none"
                stroke={c.accent}
                strokeWidth={3}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <Circle
                cx={x(index)}
                cy={y(values[index].current)}
                r={5}
                fill={c.accent}
                stroke={c.card}
                strokeWidth={2}
              />
            </Svg>
            <View
              style={{ position: 'absolute', inset: 0, flexDirection: 'row' }}
            >
              {points.map((p, i) => (
                <Pressable
                  key={p.label}
                  accessibilityRole="button"
                  accessibilityLabel={describe(i)}
                  accessibilityState={{ selected: i === selected }}
                  style={{ flex: 1 }}
                  onPress={() => select(i === selected ? undefined : i)}
                />
              ))}
            </View>
          </View>
          <View style={s.between}>
            {[
              ...new Set([0, Math.floor(points.length / 2), points.length - 1]),
            ].map((i) => (
              <Text
                key={i}
                onPress={() => select(i === selected ? undefined : i)}
                style={[s.small, { color: c.muted }]}
              >
                {points[i].label}
              </Text>
            ))}
          </View>
          {selected !== undefined && (
            <Text
              accessibilityLiveRegion="polite"
              style={[s.small, { color: c.ink }]}
            >
              {describe(selected)}
            </Text>
          )}
        </>
      )}
    </View>
  )
}

export function FocusGrid({ data, mode, c }: Props) {
  const [selection, select] = useState('')
  const daily = mode === 'today'
  const now = new Date(data.generatedAt || Date.now())
  const today = dayKey(now)
  const monday = new Date(now)
  monday.setHours(0, 0, 0, 0)
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7) - 77)
  const hours = new Map(
    (data.hourlyHeatmap ?? [])
      .filter((v) => v.date === today)
      .map((v) => [v.hour, v.minutes]),
  )
  const days = new Map(data.heatmap.map((v) => [v.date, v.minutes]))
  const cells = Array.from({ length: daily ? 24 : 84 }, (_, i) => {
    if (daily)
      return {
        label: (i % 12 || 12) + (i < 12 ? ' AM' : ' PM'),
        minutes: hours.get(i) ?? 0,
        future: i > now.getHours(),
      }
    const date = new Date(monday)
    date.setDate(date.getDate() + (i % 12) * 7 + Math.floor(i / 12))
    return {
      label: dayKey(date),
      minutes: days.get(dayKey(date)) ?? 0,
      future: date > now,
    }
  })
  const max = Math.max(1, ...cells.map((v) => v.minutes))
  const labels = daily
    ? ['12 AM / PM', '11']
    : [0, 5, 11].map((i) =>
        new Date(cells[i].label + 'T12:00:00').toLocaleDateString(undefined, {
          month: 'short',
        }),
      )
  return (
    <View style={[s.card, { backgroundColor: c.card }]}>
      <View style={s.between}>
        <Text accessibilityRole="header" style={[s.title, { color: c.ink }]}>
          {daily ? 'Focus by hour' : 'Weekly activity'}
        </Text>
        <Text style={[s.small, { color: c.muted }]}>
          {daily ? 'Today' : 'Last 12 weeks'}
        </Text>
      </View>
      <View style={{ gap: 4 }}>
        {Array.from({ length: cells.length / 12 }, (_, row) => (
          <View key={row} style={[s.row, { gap: 4 }]}>
            {cells.slice(row * 12, row * 12 + 12).map((cell) => {
              const text = cell.label + ' · ' + formatMinutes(cell.minutes)
              return (
                <Pressable
                  key={cell.label}
                  accessibilityLabel={text}
                  accessibilityRole="button"
                  disabled={cell.future}
                  onPress={() => select(selection === text ? '' : text)}
                  style={{
                    flex: 1,
                    aspectRatio: 1,
                    borderRadius: 5,
                    overflow: 'hidden',
                    backgroundColor: c.raise,
                    opacity: cell.future ? 0.35 : 1,
                    borderWidth: selection === text ? 1 : 0,
                    borderColor: c.ink,
                  }}
                >
                  <View
                    style={{
                      flex: 1,
                      backgroundColor: c.accent,
                      opacity: cell.minutes
                        ? 0.22 + (0.78 * cell.minutes) / max
                        : 0,
                    }}
                  />
                </Pressable>
              )
            })}
          </View>
        ))}
      </View>
      <View style={s.between}>
        {labels.map((label, i) => (
          <Text key={i} style={[s.small, { color: c.muted }]}>
            {label}
          </Text>
        ))}
      </View>
      {!!selection && (
        <Text style={[s.small, { color: c.ink }]}>{selection}</Text>
      )}
    </View>
  )
}
