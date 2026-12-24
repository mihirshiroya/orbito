import { Text, View } from 'react-native'
import { useState } from 'react'
import { api } from '../src/session'
import { useResource } from '../src/resource'
import {
  Action,
  Body,
  Card,
  GroupRow,
  usePalette,
  Feedback,
  Screen,
  Segments,
} from '../src/ui'
import { back } from '../src/mobile-dock'
export default function Notifications() {
  const { data, error, reload } = useResource('dashboard', api!.dashboard)
  const c = usePalette()
  const [mode, set] = useState('All')
  const list = data?.activity.filter(
    (a) =>
      mode === 'All' ||
      (mode === 'Sessions'
        ? a.kind === 'focus'
        : a.kind === 'created' || a.kind === 'completed'),
  )
  return (
    <Screen title="Notifications" back={back}>
      <Segments
        options={['All', 'Tasks', 'Sessions']}
        value={mode}
        change={set}
      />
      {error ? (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Retry" onPress={reload} />
        </>
      ) : !data ? (
        <Feedback kind="loading" message="Loading notifications…" />
      ) : null}
      {list?.length === 0 && <Body>No recent notifications</Body>}
      {!!list?.length && (
        <Card>
          {list.map((a, index) => (
            <GroupRow key={a.id} first={index === 0}>
              <View
                style={{ flexDirection: 'row', gap: 12, paddingVertical: 4 }}
              >
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    marginTop: 6,
                    backgroundColor:
                      a.kind === 'completed'
                        ? c.ok
                        : a.kind === 'focus'
                          ? c.accent
                          : c.muted,
                  }}
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text
                    style={{
                      color: c.ink,
                      fontFamily: 'InterMedium',
                      fontSize: 15,
                      lineHeight: 21,
                    }}
                  >
                    {a.text}
                  </Text>
                  <Body>{[a.meta, a.ago].filter(Boolean).join(' · ')}</Body>
                </View>
              </View>
            </GroupRow>
          ))}
        </Card>
      )}
    </Screen>
  )
}
