import { Canvas, Circle, Group, Oval, Path } from '@shopify/react-native-skia'
import brand from './brand.json'

export function Mark({ ink }: { ink: string }) {
  return (
    <Canvas accessible={false} style={{ width: 32, height: 32 }}>
      <Group transform={[{ scale: 32 / 75 }]}>
        {brand.paths.map((path) => (
          <Path key={path} path={path} color={ink} />
        ))}
      </Group>
    </Canvas>
  )
}

// The satellite moves along the outer ellipse as each setup step opens.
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
    <Canvas
      accessible={false}
      pointerEvents="none"
      style={{ width: 142, height: 92 }}
    >
      <Group origin={{ x: 71, y: 46 }} transform={[{ rotate: -0.42 }]}>
        {[65, 51, 37].map((r) => (
          <Oval
            key={r}
            x={71 - r}
            y={46 - r * 0.48}
            width={r * 2}
            height={r * 0.96}
            style="stroke"
            strokeWidth={1}
            color="#ABB9B5"
          />
        ))}
        <Circle cx={71} cy={46} r={22} color={paper} />
        <Circle cx={71} cy={46} r={20} color={ink} />
        {[-14, -9, -4, 1, 6, 11, 16].map((y) => {
          const d = Math.sqrt(380 - y * y)
          return (
            <Path
              key={y}
              path={`M ${71 - d} ${46 + y} Q 71 ${51 + y} ${71 + d} ${46 + y}`}
              style="stroke"
              strokeWidth={1.1}
              color={paper}
            />
          )
        })}
        <Circle
          cx={71 + 65 * Math.cos(angle)}
          cy={46 + 31.2 * Math.sin(angle)}
          r={5}
          color={ink}
        />
        <Circle cx={20} cy={46} r={3} color={ink} />
      </Group>
      <Path
        path="M111 65 L113 71 L119 73 L113 75 L111 81 L109 75 L103 73 L109 71 Z M34 9 L35 13 L39 14 L35 15 L34 19 L33 15 L29 14 L33 13 Z"
        color={ink}
      />
    </Canvas>
  )
}
