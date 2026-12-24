import { Pressable, Text, View } from 'react-native'
import {
  Clock,
  ListChecks,
  Target,
  TrendingDown,
  TrendingUp,
  Sun,
} from 'lucide-react-native'
import { router } from 'expo-router'
import {
  formatValue,
  metricValues,
  type ComparisonMode,
  type Metric,
} from '../../../Frontend/src/components/Ui/analytics-data'
import type { Board, Dashboard } from './api'
import { s, type Palette } from './home-style'

type MetricProps = { mode: ComparisonMode; c: Palette }
function MetricTile({ metric, mode, c }: { metric: Metric } & MetricProps) {
  const { current, previous, delta } = metricValues(metric, mode)
  const Icon =
    metric.key === 'tasks' ? ListChecks : metric.key === 'rate' ? Target : Clock
  const Arrow = delta < 0 ? TrendingDown : TrendingUp
  const color = delta === 0 ? c.muted : delta > 0 ? c.ok : c.warn
  const sessions = metric.key === 'sessions'
  const content = (
    <>
      <View
        style={[s.circle, { height: 32, width: 32, backgroundColor: c.raise }]}
      >
        <Icon size={18} color={c.ink} />
      </View>
      <Text
        style={{
          marginTop: 8,
          fontFamily: 'EntryDisplay',
          fontSize: 28,
          lineHeight: 30,
          color: c.ink,
        }}
      >
        {formatValue(metric, current)}
      </Text>
      <Text style={[s.small, { fontSize: 14, color: c.ink, marginTop: 3 }]}>
        {metric.label}
      </Text>
      <View style={[s.row, { gap: 3, marginTop: 4, flexWrap: 'wrap' }]}>
        {delta !== 0 && <Arrow color={color} size={14} />}
        <Text style={[s.small, { color }]}>{Math.abs(delta)}%</Text>
        <Text style={[s.small, { color: c.muted }]}>
          vs {formatValue(metric, previous)}
        </Text>
      </View>
    </>
  )
  const style = {
    flex: 1,
    padding: 14,
    borderRadius: 19,
    backgroundColor: c.card,
  }
  return sessions ? (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/reports')}
      style={style}
    >
      {content}
    </Pressable>
  ) : (
    <View style={style}>{content}</View>
  )
}

export function Metrics({
  data,
  board,
  mode,
  c,
}: MetricProps & { data: Dashboard; board?: Board }) {
  const focus = data.metrics.find((m) => m.key === 'focus')
  const comparison = focus && metricValues(focus, mode)
  const points = mode === 'today' ? data.daySeries : data.weekSeries
  const peak = Math.max(1, ...points.map((p) => p.current))
  const active = board?.dayActive
  const Arrow = comparison && comparison.delta < 0 ? TrendingDown : TrendingUp
  const tile = (key: Metric['key']) => {
    const metric = data.metrics.find((m) => m.key === key)
    return metric ? <MetricTile metric={metric} mode={mode} c={c} /> : null
  }
  return (
    <>
      {focus && comparison && (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Open reports"
          onPress={() => router.push('/reports')}
          style={[s.between, { marginBottom: 12, alignItems: 'flex-end' }]}
        >
          <View style={{ flex: 1.45, gap: 4 }}>
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={{
                fontFamily: 'Inter',
                fontSize: 46,
                letterSpacing: -2,
                color: c.ink,
              }}
            >
              {formatValue(focus, comparison.current)}
            </Text>
            <View style={s.row}>
              {comparison.delta !== 0 && (
                <Arrow size={15} color={comparison.delta < 0 ? c.warn : c.ok} />
              )}
              <Text
                style={[
                  s.small,
                  {
                    flexShrink: 1,
                    color: comparison.delta < 0 ? c.warn : c.ok,
                  },
                ]}
              >
                {Math.abs(comparison.delta)}% vs{' '}
                {mode === 'today' ? 'yesterday' : 'last week'}
              </Text>
            </View>
          </View>
          <View
            style={{
              height: 48,
              marginBottom: 4,
              flex: 1,
              flexDirection: 'row',
              alignItems: 'flex-end',
              gap: 5,
            }}
            accessible
            accessibilityRole="image"
            accessibilityLabel={points
              .map((p) => p.label + ' ' + p.current + ' minutes')
              .join(', ')}
          >
            {points.map((p) => (
              <View
                key={p.label}
                style={{
                  flex: 1,
                  borderRadius: 12,
                  height: Math.max(3, (48 * p.current) / peak),
                  backgroundColor: p.current === peak ? c.accent : c.muted,
                  opacity: p.current === peak ? 1 : 0.48,
                }}
              />
            ))}
          </View>
        </Pressable>
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {tile('tasks')}
        {tile('rate')}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {tile('sessions')}
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Open day controls in Kanban"
          onPress={() => router.push('/kanban')}
          style={{
            flex: 1,
            padding: 14,
            borderRadius: 19,
            backgroundColor: c.card,
          }}
        >
          <View
            style={[
              s.circle,
              { height: 32, width: 32, backgroundColor: c.raise },
            ]}
          >
            <Sun size={18} color={c.ink} />
          </View>
          <Text
            style={{
              marginTop: 8,
              fontFamily: 'EntryDisplay',
              fontSize: 28,
              lineHeight: 30,
              color: c.ink,
            }}
          >
            {active == null ? '—' : active ? 'On' : 'Off'}
          </Text>
          <Text style={[s.small, { fontSize: 14, color: c.ink, marginTop: 3 }]}>
            {active == null
              ? 'Day status'
              : active
                ? 'Day is active'
                : 'Day is inactive'}
          </Text>
          <Text style={[s.small, { color: c.muted, marginTop: 4 }]}>
            {active == null
              ? 'Open Kanban'
              : active
                ? 'Manage day'
                : 'Start your day'}
          </Text>
        </Pressable>
      </View>
    </>
  )
}
