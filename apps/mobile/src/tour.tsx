import { useState } from 'react'
import { Modal } from 'react-native'
import { Page, Button, Intro, styles } from './entry-ui'
import { View } from 'react-native'

const steps = [
  [
    'Overview',
    'Check your daily progress, weekly focus time and recent activity.',
  ],
  [
    'Start your day',
    'Open Kanban and tap Start day to enable task timers. End your day there to review habits and see your summary.',
  ],
  [
    'Kanban',
    'Create a workspace, add tasks and start focus sessions. Open a task to change its priority or move it to another workspace.',
  ],
  [
    'Calendar and sessions',
    'Open Calendar and sessions from Overview to schedule tasks and review your time for any day.',
  ],
  [
    'Notes',
    'Group notes into folders, topics and sections. Write or update Markdown in a section.',
  ],
  [
    'Profile',
    'Open Preferences to update your goals, routines, habits and skills.',
  ],
]
export function Tour({ dismiss }: { dismiss: () => void }) {
  const [index, jump] = useState(0)
  const [title, description] = steps[index]
  const last = index === steps.length - 1
  return (
    <Modal visible onRequestClose={dismiss}>
      <Page
        key={index}
        footer={
          <Button
            kind="primary"
            title={last ? 'Got it' : 'Next'}
            onPress={() => (last ? dismiss() : jump(index + 1))}
          />
        }
      >
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          {index > 0 && <Button title="Back" onPress={() => jump(index - 1)} />}
          {!last && <Button title="Skip tour" onPress={dismiss} />}
        </View>
        <Intro
          title={title}
          description={description}
          step={index}
          total={steps.length}
        />
      </Page>
    </Modal>
  )
}
