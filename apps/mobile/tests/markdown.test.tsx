import { render, screen } from '@testing-library/react-native'
import { Markdown } from '../src/markdown'

jest.mock('lucide-react-native', () => ({
  AlertCircle: 'AlertCircle',
  Inbox: 'Inbox',
}))
test('shows headings, task lists and code without fetching external images', () => {
  render(
    <Markdown
      source={
        '# Plan\n\n- [x] **Read**\n- [ ] Write\n\n`draft` ![cover](https://example.test/image)'
      }
    />,
  )
  expect(screen.getByText('Plan')).toBeTruthy()
  expect(screen.getByText(/☑ Read/)).toBeTruthy()
  expect(screen.getByText(/☐ Write/)).toBeTruthy()
  expect(screen.getByText('draft')).toBeTruthy()
  expect(screen.queryByRole('image')).toBeNull()
  expect(screen.getByText(/\[cover\]/)).toBeTruthy()
})

import Folder from '../app/folder'
import { fireEvent } from '@testing-library/react-native'
jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ id: 'f' }) }))
jest.mock('../src/session', () => ({ api: {} }))
jest.mock('../src/resource', () => ({
  useResource: () => ({
    data: {
      folder: { title: 'Notes' },
      doc: {
        topics: [
          {
            id: 't',
            title: 'Topic',
            subtopics: [
              {
                id: 's',
                title: 'Section',
                content: [
                  { id: 'code', type: 'code', content: 'console.log(42)' },
                ],
              },
            ],
          },
        ],
      },
    },
  }),
}))
test('preview preserves the unsaved Markdown source', () => {
  render(<Folder />)
  fireEvent.press(screen.getByText('Add Markdown'))
  fireEvent.changeText(screen.getByLabelText('Add Markdown'), '**Draft**')
  fireEvent.press(screen.getByText('Preview Markdown'))
  expect(screen.getByText('Draft')).toBeTruthy()
  fireEvent.press(screen.getByText('Continue editing'))
  expect(screen.getByDisplayValue('**Draft**')).toBeTruthy()
})

test('search finds code inside a section without discarding an open draft', () => {
  render(<Folder />)
  fireEvent.press(screen.getByText('Add Markdown'))
  fireEvent.changeText(
    screen.getByLabelText('Add Markdown'),
    'Work in progress',
  )
  fireEvent.changeText(screen.getByLabelText('Search this folder'), 'CONSOLE')
  expect(screen.getByText('Topic / Section')).toBeTruthy()
  fireEvent.press(screen.getByText('Clear search'))
  expect(screen.getByDisplayValue('Work in progress')).toBeTruthy()
})
