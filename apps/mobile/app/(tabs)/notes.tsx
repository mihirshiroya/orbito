import { router } from 'expo-router'
import { useState } from 'react'
import {
  Screen,
  Card,
  Action,
  Field,
  Heading,
  Feedback,
  Body,
} from '../../src/ui'
import { api } from '../../src/session'
import { useResource } from '../../src/resource'

export default function Notes() {
  const { data, error, mutate, reload, pending, offline } = useResource(
    'folders',
    api!.folders,
  )
  const [search, filter] = useState('')
  const [title, rename] = useState('')
  const folders = data?.filter((folder) =>
    folder.title.toLowerCase().includes(search.toLowerCase().trim()),
  )
  return (
    <Screen>
      <Heading>Notes</Heading>
      <Card>
        <Field label="Folder name" value={title} onChangeText={rename} />
        <Action
          title="Create folder"
          busy={pending}
          disabled={offline || !title.trim()}
          onPress={async () => {
            if (await mutate((t) => api!.newFolder(t, title.trim()))) rename('')
          }}
        />
      </Card>
      {error ? (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Retry" onPress={reload} />
        </>
      ) : null}
      {!data && !error && (
        <Feedback kind="loading" message="Loading folders…" />
      )}
      {!!data?.length && (
        <Field label="Search folders" value={search} onChangeText={filter} />
      )}
      {folders?.length === 0 && (
        <Feedback
          kind="empty"
          message={search ? 'No matching folders' : 'No folders yet'}
        />
      )}
      {folders?.map((folder) => (
        <Card key={folder.id}>
          <Heading>{folder.title}</Heading>
          <Body>{folder.items} items</Body>
          <Action
            title="Open folder"
            onPress={() =>
              router.push({ pathname: '/folder', params: { id: folder.id } })
            }
          />
        </Card>
      ))}
    </Screen>
  )
}
