// Keep the Android launch path independent of Skia's native JSI installation.
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg'
import brand from './brand.json'

export function Mark({ ink }: { ink: string }) {
  return (
    <Svg accessible={false} width={32} height={32} viewBox="0 0 75 75">
      {brand.paths.map((path) => (
        <Path key={path} d={path} fill={ink} />
      ))}
    </Svg>
  )
}

export function Orbit({
  phase,
  ink,
  paper,
}: {
  phase: number
  ink: string
  paper: string
}) {
  const angle = phase * Math.PI * 2 - 1.25
  return (
    <Svg
      accessible={false}
      pointerEvents="none"
      width={142}
      height={92}
      fill={ink}
    >
      <G transform="rotate(-24 71 46)">
        {[65, 51, 37].map((r) => (
          <Ellipse
            key={r}
            cx={71}
            cy={46}
            rx={r}
            ry={r * 0.48}
            stroke="#ABB9B5"
            fill="none"
          />
        ))}
        <Circle cx={71} cy={46} r={21} stroke={paper} strokeWidth={2} />
        {[-14, -9, -4, 1, 6, 11, 16].map((y) => {
          const d = Math.sqrt(380 - y * y)
          return (
            <Path
              key={y}
              d={`M ${71 - d} ${46 + y} Q 71 ${51 + y} ${71 + d} ${46 + y}`}
              stroke={paper}
              strokeWidth={1.1}
              fill="none"
            />
          )
        })}
        <Circle
          cx={71 + 65 * Math.cos(angle)}
          cy={46 + 31.2 * Math.sin(angle)}
          r={5}
        />
        <Circle cx={20} cy={46} r={3} />
      </G>
      <Path d="M111 65 L113 71 L119 73 L113 75 L111 81 L109 75 L103 73 L109 71 Z M34 9 L35 13 L39 14 L35 15 L34 19 L33 15 L29 14 L33 13 Z" />
    </Svg>
  )
}
