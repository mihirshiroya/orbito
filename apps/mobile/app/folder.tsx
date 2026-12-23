import { editNote } from '../src/optimistic'
import { NoteVideo } from '../src/media'
import { pickMarkdown } from '../src/import-markdown'
import { Alert, Share, View } from 'react-native'
import type { NoteKind } from '../src/api'
import { Markdown } from '../src/markdown'
import { router, useLocalSearchParams } from 'expo-router'
import { useState, useCallback } from 'react'
import {
  Screen,
  Segments,
  Card,
  Action,
  Field,
  Heading,
  Feedback,
  Body,
} from '../src/ui'
import { api } from '../src/session'
import { useResource } from '../src/resource'

function Compose({
  label,
  initial = '',
  multiline = false,
  markdown = false,
  save,
  disabled,
}: {
  label: string
  initial?: string
  multiline?: boolean
  markdown?: boolean
  disabled: boolean
  save: (v: string) => Promise<boolean>
}) {
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState('')
  async function selectFile() {
    setImporting(true)
    setImportError('')
    try {
      const text = await pickMarkdown()
      if (text === undefined) return
      const replace = () => {
        change(text)
        showPreview(false)
      }
      if (value.trim())
        Alert.alert(
          'Replace this draft?',
          'The original note stays unchanged until you save.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Replace', onPress: replace },
          ],
        )
      else replace()
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Unable to read file.')
    } finally {
      setImporting(false)
    }
  }
  const [preview, showPreview] = useState(false)
  const [editing, edit] = useState(false)
  const [value, change] = useState(initial)
  const [base, start] = useState(initial)
  if (!editing)
    return (
      <Action
        title={label}
        disabled={disabled}
        onPress={() => {
          setImportError('')
          showPreview(false)
          start(initial)
          change(initial)
          edit(true)
        }}
      />
    )
  return (
    <>
      {markdown && (
        <Action
          title="Import Markdown file"
          disabled={disabled || importing}
          onPress={selectFile}
        />
      )}
      {!!importError && <Feedback kind="error" message={importError} />}
      {markdown && (
        <Action
          title={preview ? 'Continue editing' : 'Preview Markdown'}
          onPress={() => showPreview(!preview)}
        />
      )}
      {preview ? (
        <Markdown source={value} />
      ) : (
        <Field
          label={label}
          value={value}
          editable={!disabled && !importing}
          multiline={multiline}
          onChangeText={change}
          style={
            multiline ? { minHeight: 150, textAlignVertical: 'top' } : undefined
          }
        />
      )}
      {!disabled && base !== initial && (
        <Body>
          This content changed elsewhere. Copy your draft before reopening it.
        </Body>
      )}
      <Action
        title="Save"
        disabled={disabled || importing || !value.trim() || base !== initial}
        onPress={async () => {
          edit(false)
          if (!(await save(value))) edit(true)
        }}
      />
      <Action title="Cancel" disabled={disabled} onPress={() => edit(false)} />
    </>
  )
}
export default function Folder() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const get = useCallback((t: string) => api!.folder(t, id), [id])
  const { data, error, mutate, reload, pending, offline } = useResource(
    'folder:' + id,
    get,
  )
  const [mode, setMode] = useState('Read')
  const [search, setSearch] = useState('')
  const tools = (content: React.ReactNode) => (
    <View style={{ gap: 8, display: mode === 'Edit' ? 'flex' : 'none' }}>
      {content}
    </View>
  )
  const query = search.trim().toLocaleLowerCase()
  const matches = (value: string) => value.toLocaleLowerCase().includes(query)
  const results = query
    ? data?.doc.topics.flatMap((topic) =>
        topic.subtopics.flatMap((section) => {
          const path = topic.title + ' / ' + section.title
          const blocks = section.content.filter(
            (block) => matches(block.content) || matches(block.title || ''),
          )
          if (!matches(path) && !blocks.length) return []
          return [
            {
              id: section.id,
              path,
              blocks: matches(path) ? section.content : blocks,
            },
          ]
        }),
      )
    : []
  function controls(
    kind: NoteKind,
    item: { id: string; title?: string },
    label: string,
  ) {
    const title = item.title || label
    const disabled = pending || offline
    return (
      <>
        {kind !== 'content' && (
          <Compose
            label={'Rename ' + label}
            initial={title}
            disabled={disabled}
            save={(value) =>
              mutate(
                (t) => api!.renameNote(t, kind, item.id, value.trim()),
                editNote(kind, item.id, value.trim()),
              )
            }
          />
        )}
        <Action
          title={'Delete ' + label}
          disabled={disabled}
          onPress={() =>
            Alert.alert(
              'Delete ' + label + '?',
              '“' + title + '” and its contents will be permanently deleted.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: async () => {
                    if (
                      (await mutate(
                        (t) => api!.deleteNote(t, kind, item.id),
                        editNote(kind, item.id),
                      )) &&
                      kind === 'folder'
                    )
                      router.replace('/notes')
                  },
                },
              ],
            )
          }
        />
      </>
    )
  }
  return (
    <Screen
      title={data?.folder.title ?? 'Notes'}
      back={() =>
        router.canGoBack() ? router.back() : router.replace('/notes')
      }
    >
      {error ? (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Retry" onPress={reload} />
        </>
      ) : null}
      {!data && !error && <Feedback kind="loading" message="Loading notes…" />}
      {data && (
        <>
          <Segments options={['Read', 'Edit']} value={mode} change={setMode} />
          <Field
            label="Search this folder"
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
          />
          {!!query && (
            <>
              <Action title="Clear search" onPress={() => setSearch('')} />
              {!results?.length && <Body>No matching sections</Body>}
              {results?.map((result) => (
                <Card key={result.id}>
                  <Heading>{result.path}</Heading>
                  {result.blocks.map((block) => (
                    <Body key={block.id}>{block.content}</Body>
                  ))}
                </Card>
              ))}
            </>
          )}
          <View style={{ gap: 16, display: query ? 'none' : 'flex' }}>
            {tools(
              <>
                {controls('folder', data.folder, 'folder')}
                <Compose
                  label="Add topic"
                  disabled={pending || offline}
                  save={(v) =>
                    mutate(
                      (t) => api!.topic(t, data.folder.id, v),
                      (note, result) => ({
                        ...note,
                        doc: {
                          ...note.doc,
                          topics: [
                            ...note.doc.topics,
                            {
                              id: result?.id ?? 'pending',
                              title: result?.title ?? v,
                              subtopics: [],
                            },
                          ],
                        },
                      }),
                    )
                  }
                />
              </>,
            )}
            {!data.doc.topics.length && mode === 'Read' && (
              <Action title="Add topic" onPress={() => setMode('Edit')} />
            )}
            {data.doc.topics.map((topic) => (
              <Card key={topic.id}>
                <Heading>{topic.title}</Heading>
                {tools(controls('topics', topic, 'topic'))}
                {topic.subtopics.map((section) => (
                  <View style={{ gap: 12 }} key={section.id}>
                    <Heading>{section.title}</Heading>
                    {tools(controls('subtopics', section, 'section'))}
                    {section.content.map((block) => (
                      <View style={{ gap: 8 }} key={block.id}>
                        {block.language === 'video' ? (
                          <NoteVideo
                            key={block.content}
                            source={block.content}
                          />
                        ) : block.language === 'markdown' ? (
                          <Markdown source={block.content} />
                        ) : (
                          <Body>{block.content}</Body>
                        )}
                        {block.language === 'markdown' && (
                          <Action
                            title="Share Markdown"
                            onPress={() =>
                              Share.share({ message: block.content }).catch(
                                () => Alert.alert('Could not share this note'),
                              )
                            }
                          />
                        )}
                        {(block.type === 'text' || block.type === 'code') &&
                          tools(
                            <Compose
                              label={
                                block.type === 'code'
                                  ? 'Edit code'
                                  : 'Edit text'
                              }
                              markdown={block.language === 'markdown'}
                              initial={block.content}
                              multiline
                              disabled={pending || offline}
                              save={(v) =>
                                mutate(
                                  (t) =>
                                    api!.updateBlock(
                                      t,
                                      block.id,
                                      v,
                                      block.content,
                                    ),
                                  editNote('content', block.id, v),
                                )
                              }
                            />,
                          )}
                        {mode === 'Edit' && controls('content', block, 'block')}
                      </View>
                    ))}
                    {!section.content.some(
                      (b) => b.language === 'markdown' && b.id !== 'pending',
                    ) &&
                      tools(
                        <Compose
                          label="Add Markdown"
                          markdown
                          multiline
                          disabled={pending || offline}
                          save={(v) =>
                            mutate(
                              (t) => api!.addMarkdown(t, section.id, v),
                              (note, result) => ({
                                ...note,
                                doc: {
                                  ...note.doc,
                                  topics: note.doc.topics.map((item) =>
                                    item.id === topic.id
                                      ? {
                                          ...item,
                                          subtopics: item.subtopics.map(
                                            (sub) =>
                                              sub.id === section.id
                                                ? {
                                                    ...sub,
                                                    content: [
                                                      ...sub.content,
                                                      result ?? {
                                                        id: 'pending',
                                                        content: v,
                                                        type: 'text',
                                                        language: 'markdown',
                                                      },
                                                    ],
                                                  }
                                                : sub,
                                          ),
                                        }
                                      : item,
                                  ),
                                },
                              }),
                            )
                          }
                        />,
                      )}
                  </View>
                ))}
                {tools(
                  <Compose
                    label="Add section"
                    disabled={pending || offline}
                    save={(v) =>
                      mutate(
                        (t) => api!.section(t, topic.id, v),
                        (note, result) => ({
                          ...note,
                          doc: {
                            ...note.doc,
                            topics: note.doc.topics.map((item) =>
                              item.id === topic.id
                                ? {
                                    ...item,
                                    subtopics: [
                                      ...item.subtopics,
                                      {
                                        id: result?.id ?? 'pending',
                                        title: result?.title ?? v,
                                        content: [],
                                      },
                                    ],
                                  }
                                : item,
                            ),
                          },
                        }),
                      )
                    }
                  />,
                )}
              </Card>
            ))}
          </View>
        </>
      )}
    </Screen>
  )
}
