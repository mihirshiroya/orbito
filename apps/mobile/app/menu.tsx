import { useBoardRefresh } from '../src/monitor'
import { useState } from 'react'
import { router } from 'expo-router'
import { View, Text, Pressable } from 'react-native'
import {
  ChevronRight,
  Clock,
  Bell,
  User,
  Settings,
  ChartColumn,
  SlidersHorizontal,
  Shield,
  Timer,
} from 'lucide-react-native'
import { api, useSession } from '../src/session'
import { useResource } from '../src/resource'
import {
  Action,
  Body,
  Card,
  Heading,
  Feedback,
  Screen,
  usePalette,
} from '../src/ui'
import { MobileDock, Running } from '../src/mobile-dock'
import { DayReview } from '../src/day-review'
import { s } from '../src/home-style'
import type { Review } from '../src/api'

const links = [
  ['Session log', '/sessions', Clock],
  ['Focus timer', '/timer', Timer],
  ['Notifications', '/notifications', Bell],
  ['Reports', '/reports', ChartColumn],
  ['Profile', '/profile', User],
  ['Preferences', '/preferences', SlidersHorizontal],
  ['Security', '/security', Shield],
  ['Settings', '/settings', Settings],
] as const

export default function Menu() {
  const { account } = useSession()
  const board = useResource('board', api!.board)
  const { data, error, pending, offline, mutate, reload } = board
  useBoardRefresh(reload)
  const [day, review] = useState<Review>()
  const c = usePalette()
  const user = account?.user
  if (day)
    return <DayReview {...board} day={day} done={() => review(undefined)} />
  return (
    <Screen
      title={[user?.firstName, user?.lastName].join(' ')}
      subtitle={user?.email}
      right={<Running board={data} />}
      footer={<MobileDock selected="More" />}
    >
      {error ? (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Retry" onPress={reload} />
        </>
      ) : !data ? (
        <Feedback kind="loading" message="Loading workspaces…" />
      ) : null}
      {data && (
        <>
          <View
            style={[
              s.card,
              { backgroundColor: c.card, padding: 18, borderRadius: 19 },
            ]}
          >
            <Text
              style={[s.title, { color: c.ink, fontSize: 22, lineHeight: 28 }]}
            >
              {data.dayActive ? 'Your day is active' : 'Ready when you are'}
            </Text>
            {!data.dayActive && (
              <Text style={[s.label, { color: c.muted }]}>
                Start your day to enable focus timers.
              </Text>
            )}
            <Pressable
              role="button"
              disabled={offline || pending}
              style={[
                s.button,
                {
                  backgroundColor: c.ink,
                  opacity: offline || pending ? 0.5 : 1,
                },
              ]}
              onPress={() =>
                mutate(async (token) => {
                  if (!data.dayActive)
                    return api!.startDay(token, data.dayVersion)
                  review(
                    await api!.endDay(
                      token,
                      data.activeSession?.id ?? '',
                      data.dayVersion,
                    ),
                  )
                })
              }
            >
              <Text style={[s.label, { color: c.bg }]}>
                {data.dayActive ? 'End day' : 'Start day'}
              </Text>
            </Pressable>
          </View>
          <View style={s.between}>
            <Heading>Workspaces</Heading>
            <Action title="Manage" onPress={() => router.push('/workspaces')} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {data.workspaces.slice(0, 3).map((w) => (
              <Pressable
                role="button"
                key={w.id}
                style={[
                  s.card,
                  { flexGrow: 1, flexBasis: 96, backgroundColor: c.card },
                ]}
                onPress={() =>
                  router.push({ pathname: '/workspace', params: { id: w.id } })
                }
              >
                <Text numberOfLines={2} style={[s.label, { color: c.ink }]}>
                  {w.name}
                </Text>
                <Body>
                  {
                    data.tasks.filter(
                      (t) => t.workspaceId === w.id && t.status !== 'COMPLETED',
                    ).length
                  }{' '}
                  open
                </Body>
              </Pressable>
            ))}
          </View>
        </>
      )}
      {['Your work', 'You'].map((label, i) => (
        <View key={label} style={{ gap: 8, marginTop: 8 }}>
          <Heading>{label}</Heading>
          <Card>
            {links.slice(i * 4, i * 4 + 4).map(([name, path, Icon]) => (
              <Pressable
                role="button"
                key={path}
                style={[s.row, { minHeight: 48, gap: 12 }]}
                onPress={() => router.push(path)}
              >
                <Icon color={c.ink} size={20} />
                <Text style={[s.label, { color: c.ink, flex: 1 }]}>{name}</Text>
                <ChevronRight size={18} color={c.muted} />
              </Pressable>
            ))}
          </Card>
        </View>
      ))}
    </Screen>
  )
}
