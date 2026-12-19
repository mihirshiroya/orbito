import { useState } from 'react'
import { Modal } from 'react-native'
import { Action, Body, Card, Heading, Screen, Wordmark } from './ui'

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
      <Screen>
        <Wordmark />
        <Card>
          <Body>
            {index + 1} of {steps.length}
          </Body>
          <Heading>{title}</Heading>
          <Body>{description}</Body>
          <Action
            title={last ? 'Got it' : 'Next'}
            onPress={() => (last ? dismiss() : jump(index + 1))}
          />
          {index > 0 && <Action title="Back" onPress={() => jump(index - 1)} />}
          {!last && <Action title="Skip tour" onPress={dismiss} />}
        </Card>
      </Screen>
    </Modal>
  )
}
