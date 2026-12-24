import { Folder, Plus, Search, X } from 'lucide-react-native'
import { MobileDock, Running } from '../../src/mobile-dock'
import { s } from '../../src/home-style'
import { FlatList, View, Text, Image, Pressable, TextInput } from 'react-native'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import {
  Screen,
  Card,
  Action,
  Field,
  usePalette,
  Feedback,
  Body,
} from '../../src/ui'
import { api } from '../../src/session'
import { useResource } from '../../src/resource'

const tones = ['#b89aff', '#69aaff', '#ffc34a', '#ff83be', '#52dcaa', '#44d3ee']

export default function Notes() {
  const { data, error, mutate, reload, pending, offline } = useResource(
    'folders',
    api!.folders,
  )
  const { data: board } = useResource('board', api!.board)
  const c = usePalette()
  const [creating, create] = useState(false)
  const [search, filter] = useState('')
  const [title, rename] = useState('')
  const folderTones = useMemo(
    () =>
      new Map(
        data?.map(
          (folder, index) => [folder.id, tones[index % tones.length]] as const,
        ),
      ),
    [data],
  )
  const folders = data?.filter((folder) =>
    folder.title.toLowerCase().includes(search.toLowerCase().trim()),
  )
  return (
    <Screen
      scroll={false}
      title="All notes"
      subtitle={(data?.length ?? 0) + ' folders'}
      right={
        <View style={s.row}>
          <Running board={board} />
          <Pressable
            disabled={pending || !data}
            accessibilityLabel={creating ? 'Cancel' : 'New folder'}
            accessibilityRole="button"
            style={[s.circle, { backgroundColor: c.ink }]}
            onPress={() => create(!creating)}
          >
            {creating ? <X color={c.bg} /> : <Plus color={c.bg} />}
          </Pressable>
        </View>
      }
      footer={<MobileDock selected="Notes" />}
    >
      <FlatList
        data={folders ?? []}
        initialNumToRender={5}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(row) => row.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 8 }}
        contentContainerStyle={{ paddingBottom: 128, gap: 8 }}
        ListHeaderComponent={
          <View style={{ gap: 16 }}>
            <View
              style={[
                s.row,
                {
                  borderRadius: 99,
                  backgroundColor: c.card,
                  paddingHorizontal: 16,
                },
              ]}
            >
              <Search color={c.muted} size={20} />
              <TextInput
                accessibilityLabel="Search folders"
                placeholder="Search notes..."
                placeholderTextColor={c.muted}
                value={search}
                onChangeText={filter}
                style={{
                  height: 48,
                  flex: 1,
                  fontFamily: 'Inter',
                  fontSize: 16,
                  color: c.ink,
                }}
              />
              {!!search && (
                <Pressable
                  accessibilityLabel="Clear search"
                  hitSlop={10}
                  onPress={() => filter('')}
                >
                  <X color={c.ink} />
                </Pressable>
              )}
            </View>
            {creating && (
              <Card>
                <Field
                  label="Folder name"
                  value={title}
                  onChangeText={rename}
                />
                <Action
                  title="Create folder"
                  busy={pending}
                  disabled={offline || !title.trim()}
                  onPress={async () => {
                    create(false)
                    filter('')
                    if (
                      await mutate(
                        (t) => api!.newFolder(t, title.trim()),
                        (folders, result) => [
                          result?.folder ?? {
                            id: 'pending:folder',
                            updatedAt: 0,
                            title: title.trim(),
                            items: 0,
                          },
                          ...folders,
                        ],
                      )
                    ) {
                      rename('')
                    } else {
                      create(true)
                      filter(search)
                    }
                  }}
                />
              </Card>
            )}
            {error ? (
              <>
                <Feedback kind="error" message={error} />
                <Action title="Retry" onPress={reload} />
              </>
            ) : null}
            {!data && !error && (
              <Feedback kind="loading" message="Loading folders…" />
            )}
            {folders?.length === 0 && (
              <View
                style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}
              >
                <Image
                  style={{ width: 180, height: 180 }}
                  source={
                    search
                      ? require('../../assets/kanban-no-results.png')
                      : require('../../assets/notes-empty.png')
                  }
                />
                <Text style={[s.title, { color: c.ink }]}>
                  {search ? 'No matching notes.' : 'No notes found'}
                </Text>
                {!search && !creating && (
                  <Action title="Create folder" onPress={() => create(true)} />
                )}
              </View>
            )}
          </View>
        }
        renderItem={({ item: folder }) => (
          <Pressable
            accessibilityRole="button"
            disabled={folder.id === 'pending:folder'}
            accessibilityLabel={'Open folder ' + folder.title}
            style={[
              s.card,
              {
                width: '48.7%',
                minHeight: 172,
                justifyContent: 'space-between',
                backgroundColor: c.card,
              },
            ]}
            onPress={() =>
              router.push({ pathname: '/folder', params: { id: folder.id } })
            }
          >
            <View
              style={[
                s.circle,
                { backgroundColor: folderTones.get(folder.id) },
              ]}
            >
              <Folder color="#151514" size={22} />
            </View>
            <View style={{ gap: 4 }}>
              <Text numberOfLines={2} style={[s.title, { color: c.ink }]}>
                {folder.title}
              </Text>
              <Body>{folder.items} items</Body>
            </View>
          </Pressable>
        )}
      />
    </Screen>
  )
}
