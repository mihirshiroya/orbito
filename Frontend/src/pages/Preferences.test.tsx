// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { OnboardingGate, Preferences } from './Preferences'

const api = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }))
vi.mock('../api/config', () => ({ default: api }))
vi.mock('../store', () => ({ useAppSelector: () => 'user' }))
vi.mock('../components/Ui/robot-head', () => ({ RobotHead: () => <span>Companion</span> }))
afterEach(() => {cleanup(); vi.clearAllMocks(); vi.unstubAllGlobals()})

function mount(complete = false) {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  api.get.mockResolvedValue({ data: { fields: {}, onboardingComplete: complete } })
  api.patch.mockImplementation(async (_url, patch) => ({
    data: { fields: patch, onboardingComplete: true }
  }))
  render(<QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={['/overview']}>
      <Routes>
        <Route path="/overview" element={<OnboardingGate><Preferences /></OnboardingGate>} />
        <Route path="/onboarding" element={<Preferences onboarding />} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>)
}

it('allows skipping the entire setup without storing draft answers', async () => {
  mount()
  fireEvent.change(await screen.findByLabelText('Preferred name'), { target: { value: 'Draft' } })
  expect(screen.getByLabelText('Preferred name').closest('.auth-form-frame')).toBeTruthy()
  expect(screen.queryByText('Companion')).toBeNull()
  fireEvent.click(screen.getByText('Skip setup'))
  await screen.findByText('Preferences')
  expect(api.patch).toHaveBeenCalledWith('/preferences', { onboardingComplete: true })
})

it('accepts blank steps and keeps answers across steps', async () => {
  mount()
  fireEvent.change(await screen.findByLabelText('Occupation'), { target: { value: 'Student' } })
  for (let i=0; i<5; i++) fireEvent.click(screen.getByText('Continue'))
  fireEvent.click(screen.getByText('Finish setup'))
  await screen.findByText('Student')
  expect(api.patch).toHaveBeenCalledWith('/preferences', { occupation: 'Student', onboardingComplete: true })
})

it('lets existing users add a preference', async () => {
  mount(true)
  fireEvent.click(await screen.findByLabelText('Edit Personal identity'))
  fireEvent.change(screen.getByLabelText('Preferred name'), { target: { value: 'Sam' } })
  fireEvent.click(screen.getByText('Save changes'))
  await screen.findByText('Sam')
  expect(api.patch).toHaveBeenCalledWith('/preferences', { name: 'Sam' })
})
