import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Rect, Circle } from 'react-native-svg'
import { useTheme } from './ui'

export function Progress({
  value,
  label,
  change,
  solid,
}: {
  value: number
  label: string
  solid?: string
  change?: (n: number) => void
}) {
  const theme = useTheme()
  const [width, measure] = useState(0)
  const track = Math.max(0, width - 32)
  const limit = (n: number) => Math.max(0, Math.min(100, Math.round(n)))
  const percent = Number.isFinite(value) ? limit(value) : 0
  const x = 16 + (track * percent) / 100
  function set(position: number) {
    if (track) change?.(limit(((position - 16) * 100) / track))
  }
  return (
    <View
      style={{ height: 48 }}
      accessible
      accessibilityLabel={label}
      accessibilityRole={change ? 'adjustable' : 'progressbar'}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      accessibilityActions={
        change ? [{ name: 'increment' }, { name: 'decrement' }] : []
      }
      onAccessibilityAction={(e) =>
        change?.(
          limit(percent + (e.nativeEvent.actionName === 'increment' ? 1 : -1)),
        )
      }
      onLayout={(e) => measure(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => !!change}
      onResponderGrant={(e) => set(e.nativeEvent.locationX)}
      onResponderMove={(e) => set(e.nativeEvent.locationX)}
    >
      {track > 0 && (
        <Svg width={width} height={48} pointerEvents="none">
          <Rect
            x={16}
            y={21}
            rx={3}
            width={track}
            height={6}
            fill={theme.border}
          />
          <Rect
            x={16}
            y={21}
            rx={3}
            width={x - 16}
            height={6}
            fill={solid || theme.primary}
          />
          {change && (
            <Circle cx={x} cy={24} r={10} fill={theme['text-primary']} />
          )}
        </Svg>
      )}
    </View>
  )
}
