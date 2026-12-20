import { Markdown } from '../src/markdown'
import { router, useLocalSearchParams } from 'expo-router'
import { useState, useCallback } from 'react'
import { Screen, Card, Action, Field, Heading, Feedback, Body } from '../src/ui'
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
          editable={!disabled}
          multiline={multiline}
          onChangeText={change}
          style={
            multiline ? { minHeight: 150, textAlignVertical: 'top' } : undefined
          }
        />
      )}
      {base !== initial && (
        <Body>
          This content changed elsewhere. Copy your draft before reopening it.
        </Body>
      )}
      <Action
        title="Save"
        disabled={disabled || !value.trim() || base !== initial}
        onPress={async () => {
          if (await save(value)) edit(false)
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
  return (
    <Screen>
      <Action
        title="Back to notes"
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace('/notes')
        }
      />
      {error ? (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Retry" onPress={reload} />
        </>
      ) : null}
      {!data && !error && <Feedback kind="loading" message="Loading notes…" />}
      {data && (
        <>
          <Heading>{data.folder.title}</Heading>
          <Compose
            label="Add topic"
            disabled={pending || offline}
            save={(v) => mutate((t) => api!.topic(t, data.folder.id, v))}
          />
          {data.doc.topics.map((topic) => (
            <Card key={topic.id}>
              <Heading>{topic.title}</Heading>
              {topic.subtopics.map((section) => (
                <Card key={section.id}>
                  <Heading>{section.title}</Heading>
                  {section.content.map((block) => (
                    <Card key={block.id}>
                      {block.language === 'markdown' ? (
                        <Markdown source={block.content} />
                      ) : (
                        <Body>{block.content}</Body>
                      )}
                      {block.type === 'text' && (
                        <Compose
                          label="Edit text"
                          markdown={block.language === 'markdown'}
                          initial={block.content}
                          multiline
                          disabled={pending || offline}
                          save={(v) =>
                            mutate((t) =>
                              api!.updateBlock(t, block.id, v, block.content),
                            )
                          }
                        />
                      )}
                    </Card>
                  ))}
                  {!section.content.some((b) => b.language === 'markdown') && (
                    <Compose
                      label="Add Markdown"
                      markdown
                      multiline
                      disabled={pending || offline}
                      save={(v) =>
                        mutate((t) => api!.addMarkdown(t, section.id, v))
                      }
                    />
                  )}
                </Card>
              ))}
              <Compose
                label="Add section"
                disabled={pending || offline}
                save={(v) => mutate((t) => api!.section(t, topic.id, v))}
              />
            </Card>
          ))}
        </>
      )}
    </Screen>
  )
}
