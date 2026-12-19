// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { moveSkill, type Values, type Streaks } from './preferences/model'
import { OnboardingGate, Preferences } from './Preferences'

const api = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }))
vi.mock('../api/config', () => ({ default: api }))
vi.mock('../store', () => ({ useAppSelector: () => 'user', useAppDispatch: () => vi.fn() }))
vi.mock('../components/Ui/robot-head', () => ({ RobotHead: () => <span>Companion</span> }))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

const timezone = { params: { tz: new Date().getTimezoneOffset() } }
async function mount(complete = false, fields: Values = {}, habitStreaks: Streaks = {}) {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  api.get.mockResolvedValue({ data: { fields, habitStreaks, onboardingComplete: complete } })
  api.patch.mockImplementation(async (_url, patch) => {
    fields = { ...fields, ...patch }
    return { data: { fields, habitStreaks, onboardingComplete: true } }
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/overview']}>
        <Routes>
          <Route
            path="/overview"
            element={
              <OnboardingGate>
                <Preferences />
              </OnboardingGate>
            }
          />
          <Route path="/onboarding" element={<Preferences onboarding />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  // The first visit also goes through the onboarding redirect.
  await screen.findByRole(
    'heading',
    { name: complete ? 'Preferences' : 'Personal information' },
    { timeout: 4000 },
  )
}

it('allows skipping the entire setup without storing draft answers', async () => {
  await mount()
  fireEvent.change(await screen.findByLabelText('Preferred name'), { target: { value: 'Draft' } })
  expect(screen.getByLabelText('Preferred name').closest('.auth-form-frame')).toBeTruthy()
  expect(screen.queryByText('Companion')).toBeNull()
  fireEvent.click(screen.getByText('Skip setup'))
  await screen.findByText('Preferences')
  expect(api.patch).toHaveBeenCalledWith('/preferences', { onboardingComplete: true }, timezone)
})

it('accepts blank steps and keeps answers across steps', async () => {
  await mount()
  fireEvent.click(await screen.findByLabelText('Occupation'))
  fireEvent.click(screen.getByText('Student'))
  expect(screen.queryByLabelText('Jump to step')).toBeNull()
  for (let i = 0; i < 5; i++) fireEvent.click(screen.getByText('Continue'))
  fireEvent.click(screen.getByText('Finish setup'))
  await screen.findByText('Student')
  expect(api.patch).toHaveBeenCalledWith(
    '/preferences',
    { occupation: 'Student', onboardingComplete: true },
    timezone,
  )
})

it('lets existing users add a preference', async () => {
  await mount(true)
  fireEvent.click(await screen.findByLabelText('Edit Personal identity'))
  fireEvent.change(screen.getByLabelText('Preferred name'), { target: { value: 'Sam' } })
  fireEvent.click(screen.getByText('Save changes'))
  await screen.findByText('Sam')
  expect(api.patch).toHaveBeenCalledWith('/preferences', { name: 'Sam' }, timezone)
})

it('keeps independent goals and moves learning resources with each skill', async () => {
  await mount()
  const click = (text: string) => fireEvent.click(screen.getByText(text))
  const fill = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
  fireEvent.click(await screen.findByLabelText('Areas of interest'))
  click('Design')
  click('Music')
  click('Done')
  click('Continue')
  fill('Short-term goals 1', 'Practice')
  fireEvent.click(screen.getByLabelText('Add to Short-term goals'))
  fill('Short-term goals 2', 'Perform')
  click('Continue')
  click('Continue')
  click('10 min')
  click('Continue')
  fill('Skills to acquire 1', 'Piano')
  click('Add resource')
  fill('Skills to acquire 1 resource 1', 'Etudes')
  click('Start course')
  click('Mark complete')
  click('Continue')
  click('Friendly')
  click('Finish setup')
  await screen.findByText('Piano')
  expect(screen.getByText('Etudes')).toBeTruthy()
  expect(api.patch).toHaveBeenCalledWith(
    '/preferences',
    expect.objectContaining({
      interests: [{ name: 'Design' }, { name: 'Music' }],
      shortGoal: [{ name: 'Practice' }, { name: 'Perform' }],
      personality: 'Friendly',
      reminderMinutes: '10',
      acquire: [],
      courses: [],
      skills: [{ name: 'Piano', resources: ['Etudes'], progress: 100 }],
    }),
    timezone,
  )
})

it('shows separate streaks for each habit, including duplicate names and missed days', async () => {
  await mount(
    true,
    {
      build: [{ name: 'English practice' }, { name: 'English practice' }],
      habits: 'Walk',
      reduce: 'Scrolling',
    },
    { build: [4, 0], habits: [21], reduce: [1] },
  )
  await screen.findByText('4 days')
  expect(screen.getByText('0 days')).toBeTruthy()
  expect(screen.getByText('21 days')).toBeTruthy()
  expect(screen.getByText('1 day')).toBeTruthy()
})

it('completes and reopens one goal without dropping dates or sibling goals', async () => {
  const goal = { name: 'Read', date: '2028-10-19' }
  const sibling = { name: 'Write' }
  await mount(true, { learning: [goal, sibling] })
  const toggle = await screen.findByLabelText('Completed Read')
  fireEvent.click(toggle)
  await waitFor(() =>
    expect(api.patch).toHaveBeenCalledWith(
      '/preferences',
      { learning: [{ ...goal, completed: true }, sibling] },
      timezone,
    ),
  )
  await waitFor(() => expect(toggle.hasAttribute('disabled')).toBe(false))
  fireEvent.click(toggle)
  await waitFor(() =>
    expect(api.patch).toHaveBeenCalledWith(
      '/preferences',
      { learning: [{ ...goal, completed: false }, sibling] },
      timezone,
    ),
  )
})

it('edits goals in a dialog with a date for every goal type and discards unsaved changes', async () => {
  await mount(true, { personal: [{ name: 'Run' }] })
  fireEvent.click(await screen.findByLabelText('Edit Goals and ambitions'))
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getAllByText('Choose date')).toHaveLength(6)
  expect(screen.queryByText('Companion')).toBeNull()
  fireEvent.change(dialog.getByLabelText('Personal goals 1'), { target: { value: 'Draft' } })
  fireEvent.click(dialog.getByText('Cancel'))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByText('Run')).toBeTruthy()
  expect(api.patch).not.toHaveBeenCalled()
})

it('moves skills in every direction and reorders within a list', () => {
  const skill = { name: 'Drawing', progress: 45, resources: ['Sketchbook'] }
  const other = { name: 'Music' }
  for (const from of ['acquire', 'courses', 'skills']) {
    for (const to of ['acquire', 'courses', 'skills']) {
      const before = { [from]: [skill, other] }
      expect(moveSkill(before, from, 0, to, 1)).toEqual(
        from === to ? { [from]: [other, skill] } : { [from]: [other], [to]: [skill] },
      )
      expect(before[from]).toEqual([skill, other])
    }
  }
})

it('persists the edited percentage with the skill and restores its column after a failed move', async () => {
  await mount(true, { skills: [{ name: 'Drawing', resources: ['Book'] }] })
  fireEvent.click(await screen.findByLabelText('Edit Skills and knowledge'))
  const editor = within(screen.getByRole('dialog'))
  fireEvent.change(editor.getByLabelText('Current skills 1 progress'), { target: { value: '78' } })
  fireEvent.change(editor.getByLabelText('Move Drawing to'), { target: { value: 'acquire' } })
  fireEvent.click(editor.getByText('Save changes'))
  await screen.findByText('78%')
  expect(api.patch).toHaveBeenCalledWith(
    '/preferences',
    { skills: [], acquire: [{ name: 'Drawing', resources: ['Book'], progress: 78 }] },
    timezone,
  )
  api.patch.mockRejectedValueOnce(new Error('offline'))
  fireEvent.change(screen.getByLabelText('Move Drawing to'), { target: { value: 'courses' } })
  await screen.findByRole('alert')
  expect(screen.getByText('Drawing').closest('[data-stage]')?.getAttribute('data-stage')).toBe('acquire')
})
