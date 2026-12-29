import { act } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderHookWithProviders } from '@turystack/react-testing'

import { RESEND_COUNTDOWN_SECONDS } from '@/hooks/use-resend-countdown/use-resend-countdown.constants.js'
import { useResendCountdown } from '@/hooks/use-resend-countdown/use-resend-countdown.js'

beforeEach(() => {
  vi.useFakeTimers()
})

describe('useResendCountdown', () => {
  it('starts full, as minutes and two-digit seconds, and waits', () => {
    const { result } = renderHookWithProviders(() => useResendCountdown())

    expect(result.current.secondsLeft).toBe(RESEND_COUNTDOWN_SECONDS)
    expect(result.current.time).toBe('1:00')
    expect(result.current.waiting).toBe(true)
  })

  it('counts down and frees the resend when it reaches zero', async () => {
    const { result } = renderHookWithProviders(() => useResendCountdown())

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000)
    })

    expect(result.current.time).toBe('0:45')
    expect(result.current.waiting).toBe(true)

    await act(async () => {
      await vi.advanceTimersByTimeAsync((RESEND_COUNTDOWN_SECONDS - 15) * 1000)
    })

    expect(result.current.secondsLeft).toBe(0)
    expect(result.current.time).toBe('0:00')
    expect(result.current.waiting).toBe(false)
  })

  it('starts over on restart', async () => {
    const { result } = renderHookWithProviders(() => useResendCountdown())

    await act(async () => {
      await vi.advanceTimersByTimeAsync(RESEND_COUNTDOWN_SECONDS * 1000)
    })

    expect(result.current.waiting).toBe(false)

    act(() => {
      result.current.restart()
    })

    expect(result.current.time).toBe('1:00')
    expect(result.current.waiting).toBe(true)
  })

  it('waits until the instant the API answered, at the start and on restart', async () => {
    const { result } = renderHookWithProviders(() =>
      useResendCountdown(new Date(Date.now() + 20_000).toISOString()),
    )

    expect(result.current.time).toBe('0:20')

    act(() => {
      result.current.restart(new Date(Date.now() + 90_000).toISOString())
    })

    expect(result.current.time).toBe('1:30')
  })

  it('reads the clock, so a tab the browser slowed down still frees it on time', async () => {
    const { result } = renderHookWithProviders(() => useResendCountdown())

    vi.setSystemTime(Date.now() + RESEND_COUNTDOWN_SECONDS * 1000)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000)
    })

    expect(result.current.waiting).toBe(false)
  })
})
