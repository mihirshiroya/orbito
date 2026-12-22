import { Pressable, Text, View } from 'react-native'
import {
  ArrowUpRight,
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
import { homeColors, s, type Palette } from './home-style'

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
        style={[s.circle, { height: 40, width: 40, backgroundColor: c.raise }]}
      >
        <Icon size={18} color={c.ink} />
      </View>
      <Text
        style={{
          marginTop: 12,
          fontFamily: 'EntryDisplay',
          fontSize: 28,
          lineHeight: 30,
          color: c.ink,
        }}
      >
        {formatValue(metric, current)}
      </Text>
      <Text style={[s.small, { fontSize: 14, color: c.ink, marginTop: 6 }]}>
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
    padding: 16,
    borderRadius: 28,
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
  const flip = homeColors(!c.dark)
  const focus = data.metrics.find((m) => m.key === 'focus')
  const comparison = focus && metricValues(focus, mode)
  const points = mode === 'today' ? data.daySeries : data.weekSeries
  const peak = Math.max(1, ...points.map((p) => p.current))
  const active = board?.dayActive
  const Arrow = comparison && comparison.delta < 0 ? TrendingDown : TrendingUp
  const tile = (key: Metric['key'], palette: Palette) => {
    const metric = data.metrics.find((m) => m.key === key)
    return metric ? (
      <MetricTile metric={metric} mode={mode} c={palette} />
    ) : null
  }
  return (
    <>
      {focus && comparison && (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Open reports"
          onPress={() => router.push('/reports')}
          style={{
            backgroundColor: c.accent,
            borderRadius: 36,
            padding: 20,
            gap: 20,
          }}
        >
          <View style={[s.between, { alignItems: 'flex-start' }]}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[s.label, { color: c.on }]}>{focus.label}</Text>
              <Text
                adjustsFontSizeToFit
                numberOfLines={1}
                style={{
                  fontFamily: 'EntryDisplay',
                  fontSize: 46,
                  lineHeight: 50,
                  letterSpacing: -1,
                  color: c.on,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {formatValue(focus, comparison.current)}
              </Text>
            </View>
            <View style={[s.circle, { backgroundColor: 'white' }]}>
              <ArrowUpRight size={22} color="#0d0d0d" />
            </View>
          </View>
          <View style={[s.between, { alignItems: 'flex-end', gap: 24 }]}>
            <View
              style={[
                s.row,
                {
                  backgroundColor: 'white',
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 50,
                  maxWidth: '60%',
                },
              ]}
            >
              {comparison.delta !== 0 && <Arrow size={15} color="#0d0d0d" />}
              <Text
                style={[
                  s.small,
                  {
                    fontFamily: 'InterMedium',
                    color: '#0d0d0d',
                    flexShrink: 1,
                  },
                ]}
              >
                {Math.abs(comparison.delta)}% vs{' '}
                {mode === 'today' ? 'yesterday' : 'last week'}
              </Text>
            </View>
            <View
              style={{
                height: 72,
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
                    height: Math.max(3, (72 * p.current) / peak),
                    backgroundColor: c.on,
                    opacity: p.current === peak ? 1 : 0.48,
                  }}
                />
              ))}
            </View>
          </View>
        </Pressable>
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {tile('tasks', c)}
        {tile('rate', flip)}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {tile('sessions', flip)}
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Open day controls in Kanban"
          onPress={() => router.push('/kanban')}
          style={{
            flex: 1,
            padding: 16,
            borderRadius: 28,
            backgroundColor: c.card,
          }}
        >
          <View
            style={[
              s.circle,
              { height: 40, width: 40, backgroundColor: c.raise },
            ]}
          >
            <Sun size={18} color={c.ink} />
          </View>
          <Text
            style={{
              marginTop: 12,
              fontFamily: 'EntryDisplay',
              fontSize: 28,
              lineHeight: 30,
              color: c.ink,
            }}
          >
            {active == null ? '—' : active ? 'On' : 'Off'}
          </Text>
          <Text style={[s.small, { fontSize: 14, color: c.ink, marginTop: 6 }]}>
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
