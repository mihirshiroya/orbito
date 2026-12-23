import { useState } from 'react'
import { api } from '../src/session'
import { useResource } from '../src/resource'
import {
  Action,
  Body,
  Card,
  Heading,
  Feedback,
  Screen,
  Segments,
} from '../src/ui'
import { back } from '../src/mobile-dock'
export default function Notifications() {
  const { data, error, reload } = useResource('dashboard', api!.dashboard)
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
      {list?.map((a) => (
        <Card key={a.id}>
          <Heading>{a.text}</Heading>
          <Body>{[a.meta, a.ago].filter(Boolean).join(' · ')}</Body>
        </Card>
      ))}
    </Screen>
  )
}
