import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Circle, Stop } from 'react-native-svg'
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
          {!solid && (
            <Defs>
              <LinearGradient id="fill" x1="0%" x2="100%" y1="0%" y2="0%">
                <Stop offset="0" stopColor="#ff7862" />
                <Stop offset="0.25" stopColor="#ffd0b1" />
                <Stop offset="0.62" stopColor="#c9ccee" />
                <Stop offset="1" stopColor="#efb6e4" />
              </LinearGradient>
              <LinearGradient id="dot" x1="0%" x2="0%" y1="0%" y2="100%">
                <Stop offset="0" stopColor="#8bc5ff" />
                <Stop offset="1" stopColor="#2884ff" />
              </LinearGradient>
            </Defs>
          )}
          <Rect
            x={16}
            y={19}
            rx={5}
            width={track}
            height={10}
            fill={theme.border}
          />
          <Rect
            x={16}
            y={19}
            rx={5}
            width={x - 16}
            height={10}
            fill={solid || 'url(#fill)'}
          />
          <Circle
            cx={x}
            cy={24}
            r={16}
            fill={solid || '#2884ff'}
            opacity={0.15}
          />
          <Circle
            cx={x}
            cy={24}
            r={12}
            fill={solid || '#2884ff'}
            opacity={0.2}
          />
          <Circle cx={x} cy={24} r={9} fill={solid || 'url(#dot)'} />
        </Svg>
      )}
    </View>
  )
}
