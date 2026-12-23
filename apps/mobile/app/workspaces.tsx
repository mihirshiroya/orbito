import { newWorkspace } from '../src/optimistic'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { api } from '../src/session'
import { useResource } from '../src/resource'
import {
  Action,
  Body,
  Card,
  Field,
  Feedback,
  Screen,
  usePalette,
} from '../src/ui'
import { s } from '../src/home-style'
import { back } from '../src/mobile-dock'
import { Ellipsis } from 'lucide-react-native'
export default function Workspaces() {
  const { data, error, reload, mutate, pending, offline } = useResource(
    'board',
    api!.board,
  )
  const [name, set] = useState('')
  const [creating, show] = useState(false)
  const c = usePalette()
  return (
    <Screen title="Workspaces" back={back}>
      {error ? (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Retry" onPress={reload} />
        </>
      ) : !data ? (
        <Feedback kind="loading" message="Loading workspaces…" />
      ) : null}
      {data?.workspaces.map((w, index) => {
        const tasks = data.tasks.filter((t) => t.workspaceId === w.id)
        const done = tasks.filter((t) => t.status === 'COMPLETED').length
        return (
          <View
            key={w.id}
            style={[
              s.row,
              { backgroundColor: c.card, borderRadius: 28, paddingRight: 4 },
            ]}
          >
            <Pressable
              disabled={pending}
              accessibilityRole="button"
              style={[s.row, { flex: 1, minHeight: 76, padding: 12, gap: 12 }]}
              onPress={() =>
                router.push({ pathname: '/workspace', params: { id: w.id } })
              }
            >
              <View style={[s.circle, { backgroundColor: c.raise }]}>
                <View
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 8,
                    backgroundColor: [
                      '#8b5cf6',
                      '#3b82f6',
                      '#ec4899',
                      '#10b981',
                    ][index % 4],
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={[s.title, { color: c.ink }]}>
                  {w.name}
                </Text>
                <Body>
                  {tasks.length - done} open · {done} completed
                </Body>
              </View>
            </Pressable>
            <Pressable
              style={s.circle}
              disabled={pending}
              accessibilityRole="button"
              accessibilityLabel={'Settings for ' + w.name}
              onPress={() =>
                router.push({
                  pathname: '/details',
                  params: { workspaceId: w.id },
                })
              }
            >
              <Ellipsis color={c.ink} />
            </Pressable>
          </View>
        )
      })}
      {creating ? (
        <Card>
          <Field label="Workspace name" value={name} onChangeText={set} />
          <Action
            title="Create workspace"
            disabled={!name.trim() || offline}
            busy={pending}
            onPress={async () => {
              if (
                await mutate(
                  (token) => api!.newWorkspace(token, name.trim()),
                  newWorkspace(name.trim()),
                )
              ) {
                set('')
                show(false)
              }
            }}
          />
          <Action title="Cancel" onPress={() => show(false)} />
        </Card>
      ) : (
        <Action title="New workspace" onPress={() => show(true)} />
      )}
    </Screen>
  )
}
