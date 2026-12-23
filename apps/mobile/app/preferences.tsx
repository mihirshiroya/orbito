import { useState } from 'react'
import { Text, View, Pressable } from 'react-native'
import { sections } from '../../../Frontend/src/pages/preferences/model'
import { useSession } from '../src/session'
import { Editor } from '../src/editor'
import { Screen, Card, Heading, Body, usePalette } from '../src/ui'
import { s } from '../src/home-style'
import { back } from '../src/mobile-dock'
export default function Preferences() {
  const { account } = useSession()
  const [editing, edit] = useState<number>()
  const c = usePalette()
  if (editing !== undefined)
    return <Editor initialStep={editing} onClose={() => edit(undefined)} />
  return (
    <Screen title="Preferences" back={back}>
      {sections.map((section, index) => {
        const rows = section.fields
          .map(([field, label]) => {
            const value = account?.preferences.fields[field]
            const description = Array.isArray(value)
              ? value
                  .map((v) => [v.name, v.date].filter(Boolean).join(' · '))
                  .join(', ')
              : value
            return { field, label, description }
          })
          .filter((row) => row.description)
        return (
          <Card key={section.title}>
            <View style={s.between}>
              <View style={{ flex: 1 }}>
                <Heading>{section.title}</Heading>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={'Edit ' + section.title}
                style={[s.button, { backgroundColor: c.raise }]}
                onPress={() => edit(index)}
              >
                <Text style={[s.label, { color: c.ink }]}>Edit</Text>
              </Pressable>
            </View>
            {!rows.length && <Body>No preferences set</Body>}
            {rows.map((row) => (
              <View key={row.field} style={{ gap: 2 }}>
                <Body>{row.label}</Body>
                <Text style={[s.label, { color: c.ink }]}>
                  {row.description}
                </Text>
              </View>
            ))}
          </Card>
        )
      })}
    </Screen>
  )
}
