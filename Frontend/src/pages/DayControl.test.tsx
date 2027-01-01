// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Menu } from '@base-ui/react/menu'
import { useDayControl } from './DayControl'

const mock = vi.hoisted(() => ({ active: false, post: vi.fn(), dispatch: vi.fn() }))
vi.mock('../api/config', () => ({ default: { post: mock.post } }))
vi.mock('../store', () => ({ useAppDispatch: () => mock.dispatch, useAppSelector: () => ({ selectedDate: '2026-12-17' }) }))
vi.mock('../store/slices/taskSlice', () => ({
  useTaskStore: () => ({ dayActive: mock.active, dayVersion: 7, timer: { sessionId: mock.active ? 'running' : '' }, status: 'succeeded' }),
  fetchTasks: () => ({ type: 'fetchBoard' })
}))
vi.mock('../store/slices/analyticsSlice', () => ({ selectSessions: vi.fn(), fetchOverview: vi.fn(), fetchSessions: vi.fn() }))
vi.mock('../lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('../components/Ui/app-dialog', () => ({
  AppDialog: ({ title }: { title: string }) => <div>{title}</div>, AppDialogButton: () => null
}))

function ProfileMenu() {
  const { daySwitch, daySummary } = useDayControl()
  return <><Menu.Root defaultOpen>
    <Menu.Trigger>Profile</Menu.Trigger>
    <Menu.Portal><Menu.Positioner><Menu.Popup>{daySwitch}</Menu.Popup></Menu.Positioner></Menu.Portal>
  </Menu.Root>{daySummary}</>
}

afterEach(() => { cleanup(); vi.clearAllMocks() })

it.each([false, true])('switches the day from active=%s', async active => {
  mock.active = active
  mock.post.mockResolvedValue({ data: { dayActive: !active, tasks: [], completed: [], sessions: 0, seconds: 0 } })
  render(<ProfileMenu />)
  const control = await screen.findByRole('menuitemcheckbox', { name: active ? 'End day' : 'Start day' })
  expect(control.getAttribute('aria-checked')).toBe(String(active))
  fireEvent.click(control)
  await vi.waitFor(() => expect(mock.dispatch).toHaveBeenCalledWith({ type: 'fetchBoard' }))
  expect(mock.post.mock.calls[0][0]).toBe(active ? '/tasks/day/end' : '/tasks/day/start')
  expect(mock.post.mock.calls[0][1]).toEqual({
    expectedDayVersion: 7,
    expectedSessionId: active ? 'running' : '',
  })
  if (active) await screen.findByText('Today’s summary')
})
