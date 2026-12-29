// turystack:file-if sign_in_password || sign_in_code || contact_code
import { act } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiFailure, renderHookWithProviders } from '@turystack/react-testing'

import { useSentCode } from './use-sent-code'
import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch'

async function pass(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

beforeEach(() => {
  vi.useFakeTimers()
})

describe('useSentCode', () => {
  it('says the code expired at the instant it does, and not before', async () => {
    const { result } = renderHookWithProviders(() =>
      useSentCode(makeCodeDispatch()),
    )

    expect(result.current.expired).toBe(false)

    await pass(9 * 60_000)
    expect(result.current.expired).toBe(false)

    await pass(60_000)
    expect(result.current.expired).toBe(true)
  })

  it('starts over with the code sent again', async () => {
    const { result } = renderHookWithProviders(() =>
      useSentCode(makeCodeDispatch()),
    )

    await pass(10 * 60_000)
    act(() => result.current.restart(makeCodeDispatch()))

    expect(result.current.expired).toBe(false)
    expect(result.current.time).toBe('1:00')
    expect(result.current.waiting).toBe(true)
  })

  it('waits what a refused resend asked for, keeping the code in force', () => {
    const { result } = renderHookWithProviders(() =>
      useSentCode(makeCodeDispatch()),
    )

    act(() =>
      result.current.hold(
        apiFailure(429, 'iam.otp_limit_exceeded', 'Too many codes', {
          retry_after: 300,
        }),
      ),
    )

    expect(result.current.time).toBe('5:00')
    expect(result.current.expired).toBe(false)
  })

  it('has nothing to expire before a code goes out', () => {
    const { result } = renderHookWithProviders(() => useSentCode())

    expect(result.current.expired).toBe(false)
  })
})
