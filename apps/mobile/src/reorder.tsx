import { useRef, useState } from 'react'
import { Text, View } from 'react-native'
import { Action, Body, useTheme } from './ui'
import type { Task } from './api'

const height = 52
export function OrderList({
  tasks,
  disabled,
  save,
}: {
  tasks: Task[]
  disabled: boolean
  save: (ids: string[]) => void
}) {
  const theme = useTheme()
  const [expanded, setExpanded] = useState(false)
  const [drag, setDrag] = useState<{ from: number; to: number }>()
  const origin = useRef(0)
  const target = useRef(0)
  const offset = (index: number) => {
    if (!drag) return 0
    const { from, to } = drag
    if (index === from) return to - from
    if (index > from && index <= to) return -1
    if (index < from && index >= to) return 1
    return 0
  }
  return (
    <>
      <Action
        title={expanded ? 'Close ordering' : 'Drag to reorder'}
        disabled={disabled && !expanded}
        onPress={() => setExpanded(!expanded)}
      />
      {expanded && (
        <View>
          <Body>Drag a handle to move a task. Release to save.</Body>
          {tasks.map((task, index) => (
            <View
              key={task.id}
              style={{
                height,
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor:
                  drag?.from === index ? theme['surface-soft'] : theme.surface,
                transform: [{ translateY: offset(index) * height }],
              }}
            >
              <View
                accessibilityLabel={'Drag ' + task.title}
                style={{
                  width: 52,
                  height,
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
                onStartShouldSetResponder={() => !disabled}
                onResponderGrant={(e) => {
                  origin.current = e.nativeEvent.pageY
                  target.current = index
                  setDrag({ from: index, to: index })
                }}
                onResponderTerminationRequest={() => false}
                onResponderTerminate={() => setDrag(undefined)}
                onResponderMove={(e) => {
                  const to = Math.min(
                    tasks.length - 1,
                    Math.max(
                      0,
                      index +
                        Math.round(
                          (e.nativeEvent.pageY - origin.current) / height,
                        ),
                    ),
                  )
                  if (target.current !== to) {
                    target.current = to
                    setDrag({ from: index, to })
                  }
                }}
                onResponderRelease={() => {
                  setDrag(undefined)
                  if (disabled || index === target.current) return
                  const ids = tasks.map((t) => t.id)
                  ids.splice(index, 1)
                  ids.splice(target.current, 0, task.id)
                  save(ids)
                }}
              >
                <Text style={{ fontSize: 24, color: theme.primary }}>☰</Text>
              </View>
              <Text
                numberOfLines={1}
                style={{ flex: 1, color: theme['text-primary'] }}
              >
                {task.title}
              </Text>
            </View>
          ))}
        </View>
      )}
    </>
  )
}
