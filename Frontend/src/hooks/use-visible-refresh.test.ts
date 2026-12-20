// @vitest-environment jsdom
import { renderHook, act } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useVisibleRefresh } from './use-visible-refresh'

it('skips hidden windows and concurrent reads and detaches on unmount', async () => {
  vi.useFakeTimers()
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  const refresh = vi.fn(async () => {})
  const view = renderHook(() => useVisibleRefresh(refresh))
  try {
    await vi.advanceTimersByTimeAsync(30000)
    expect(refresh).not.toHaveBeenCalled()
    visibility.mockReturnValue('visible')
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
      window.dispatchEvent(new Event('online'))
    })
    expect(refresh).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(30000)
    expect(refresh).toHaveBeenCalledTimes(2)
    view.unmount()
    window.dispatchEvent(new Event('online'))
    expect(refresh).toHaveBeenCalledTimes(2)
  } finally {
    visibility.mockRestore()
    vi.useRealTimers()
  }
})
