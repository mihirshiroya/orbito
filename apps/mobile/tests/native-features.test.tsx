import { fireEvent, render, screen } from '@testing-library/react-native'
import { Heatmaps } from '../src/heatmaps'
import { pickMarkdown } from '../src/import-markdown'
import { Markdown } from '../src/markdown'

jest.mock('lucide-react-native', () => ({
  AlertCircle: 'AlertCircle',
  Inbox: 'Inbox',
}))
jest.mock('../src/session', () => ({ api: {} }))
jest.mock('../src/resource', () => ({
  useResource: () => ({
    data: { hourlyHeatmap: [{ date: '2026-01-01', hour: 0, minutes: 15 }] },
  }),
}))
const mockPick = jest.fn()
const mockDelete = jest.fn()
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: () => mockPick(),
}))
jest.mock('expo-file-system', () => ({
  Paths: { cache: { uri: 'file:///cache/' } },
  File: class {
    uri: string
    constructor(uri: string) {
      this.uri = uri
    }
    size = 32
    text = async () => '\uFEFF# Draft'
    delete = mockDelete
  },
}))
test('imports UTF-8 source and cleans up only picker copies', async () => {
  mockPick.mockResolvedValueOnce({ canceled: true })
  expect(await pickMarkdown()).toBeUndefined()
  mockPick.mockResolvedValueOnce({
    assets: [{ name: 'note.MD', uri: 'file:///cache/DocumentPicker/note.MD' }],
  })
  expect(await pickMarkdown()).toBe('# Draft')
  mockPick.mockResolvedValueOnce({
    assets: [{ name: 'other.png', uri: 'file:///outside/other.png' }],
  })
  await expect(pickMarkdown()).rejects.toThrow('Markdown file')
  expect(mockDelete).toHaveBeenCalledTimes(1)
})
test('only loads images on request and skips insecure sources', () => {
  render(
    <Markdown
      source={
        '![Plan](https://example.org/a.png) ![Other](http://example.org/b.png)'
      }
    />,
  )
  expect(screen.queryByLabelText('Plan')).toBeNull()
  expect(screen.queryByText('Load Other from example.org')).toBeNull()
  fireEvent.press(screen.getByText('Load Plan from example.org'))
  expect(screen.getByLabelText('Plan')).toBeTruthy()
})
test('selects daily and hourly cells independently', () => {
  render(
    <Heatmaps
      days={[{ date: '2026-01-01', minutes: 45, completed: 3, value: 2 }]}
    />,
  )
  for (const label of [
    '2026-01-01 · 45 min · 3 completed',
    '2026-01-01 · 00:00 · 15 min',
  ]) {
    fireEvent.press(screen.getByLabelText(label))
    expect(screen.getByText(label)).toBeTruthy()
  }
})
test('video blocks use approved HTTPS sources and wait for consent', () => {
  const fence = String.fromCharCode(96).repeat(3)
  const source = [
    'https://youtu.be/abcdefghijk',
    'https://vimeo.com/12345',
    'https://example.org/clip.mp4',
    'http://example.org/test.mp4',
  ]
    .map((url) => fence + 'video\n' + url + '\n' + fence)
    .join('\n\n')
  render(<Markdown source={source} />)
  expect(
    screen.getByText('Load video from www.youtube-nocookie.com'),
  ).toBeTruthy()
  expect(screen.getByText('Load video from player.vimeo.com')).toBeTruthy()
  expect(screen.getByText('Load video from example.org')).toBeTruthy()
  expect(screen.getByText('Unsupported video URL')).toBeTruthy()
})
