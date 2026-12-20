import { router } from 'expo-router'
import { View, Text } from 'react-native'
import { api, useSession } from '../../src/session'
import { useResource } from '../../src/resource'
import {
  Action,
  Screen,
  Card,
  Heading,
  Body,
  Feedback,
  useTheme,
} from '../../src/ui'

function Dashboard() {
  const { account } = useSession()
  const c = useTheme()
  const { data, error, reload } = useResource('dashboard', api!.dashboard)
  const peak = Math.max(
    1,
    ...(data?.weekSeries ?? []).map((day) => day.current),
  )
  return (
    <>
      <Body>
        {new Date().toLocaleDateString(undefined, {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        })}
      </Body>
      <Heading>Welcome, {account?.user.firstName}</Heading>
      <Action
        title="Calendar and sessions"
        onPress={() => router.push('/calendar')}
      />
      <Action
        title="Focus and productivity reports"
        onPress={() => router.push('/reports')}
      />
      {error ? (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Retry" onPress={reload} />
        </>
      ) : null}
      {!data && !error && (
        <Feedback kind="loading" message="Loading overview…" />
      )}
      {data && (
        <>
          <Card>
            <Heading>Today</Heading>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {data.metrics.map((metric) => (
                <View
                  key={metric.key}
                  style={{
                    flexGrow: 1,
                    flexBasis: '45%',
                    borderRadius: 9,
                    padding: 12,
                    backgroundColor: c.surface,
                  }}
                >
                  <Body>{metric.label}</Body>
                  <Heading>
                    {metric.today}
                    {metric.unit === 'minutes'
                      ? ' min'
                      : metric.unit === 'percent'
                        ? '%'
                        : ''}
                  </Heading>
                </View>
              ))}
            </View>
          </Card>
          <Card>
            <Heading>Focus this week</Heading>
            {data.weekSeries.map((day) => (
              <View
                key={day.label}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
              >
                <Text style={{ color: c['text-secondary'], width: 42 }}>
                  {day.label}
                </Text>
                <View
                  style={{
                    flex: 1,
                    backgroundColor: c.surface,
                    height: 8,
                    borderRadius: 4,
                  }}
                >
                  <View
                    style={{
                      backgroundColor: c.primary,
                      width: `${(100 * day.current) / peak}%`,
                      height: 8,
                      borderRadius: 4,
                    }}
                  />
                </View>
                <Body>{day.current} min</Body>
              </View>
            ))}
          </Card>
          <Card>
            <Heading>Recent activity</Heading>
            {!data.activity.length && (
              <Feedback kind="empty" message="No recent activity" />
            )}
            {data.activity.map((item) => (
              <View key={item.id} style={{ flexDirection: 'row', gap: 12 }}>
                <View
                  style={{
                    backgroundColor: c.primary,
                    width: 12,
                    height: 12,
                    borderRadius: 3,
                    marginTop: 5,
                  }}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: 'InterMedium',
                      color: c['text-primary'],
                    }}
                  >
                    {item.text}
                  </Text>
                  <Body>
                    {[item.meta, item.ago].filter(Boolean).join(' · ')}
                  </Body>
                </View>
              </View>
            ))}
          </Card>
        </>
      )}
    </>
  )
}
export default function Overview() {
  return (
    <Screen>
      <Dashboard />
    </Screen>
  )
}
