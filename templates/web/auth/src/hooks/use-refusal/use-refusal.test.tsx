import { act } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { apiFailure, renderHookWithProviders } from '@turystack/react-testing'

import { useRefusal } from './use-refusal'
import messages from '@/i18n/__BASE_LOCALE__/index'

const TOO_MANY = apiFailure(429, 'iam.otp_limit_exceeded', 'Too many codes', {
  retry_after: 42,
})

const ENDED = apiFailure(401, 'oauth.invalid_grant', 'Expired')

function mount(loginHint?: string) {
  const assign = vi.fn()

  vi.stubGlobal('location', {
    ...window.location,
    assign,
  })

  const { result } = renderHookWithProviders(() =>
    useRefusal({
      clientId: '__PRODUCT_APP__',
      loginHint,
    }),
  )

  return {
    assign,
    result,
  }
}

describe('useRefusal', () => {
  it('holds the submit for the wait a refusal asked for, then lets it go', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
    })

    const { result } = mount()

    act(() => result.current.fail(TOO_MANY))

    expect(result.current.message).toContain(
      messages.iam.errors.otp_limit_exceeded,
    )
    expect(result.current.message).toContain('42')
    expect(result.current.reason).toContain('42')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(42_000)
    })

    expect(result.current.reason).toBeUndefined()
    expect(result.current.message).toBe(messages.iam.errors.otp_limit_exceeded)
  })

  it('says the refusal of an action beside the submit without holding it', () => {
    const { result } = mount()

    act(() => result.current.show(TOO_MANY))

    expect(result.current.message).toBe(messages.iam.errors.otp_limit_exceeded)
    expect(result.current.reason).toBeUndefined()
  })

  it('starts over in the application that asked once the sign-in ended, for what it was started for', () => {
    const { assign, result } = mount('invitation:token_1')

    act(() => result.current.fail(ENDED))

    expect(result.current.message).toBe(messages.oauth.errors.invalid_grant)
    result.current.onSignInAgain?.()
    expect(assign).toHaveBeenCalledExactlyOnceWith(
      'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?login_hint=invitation%3Atoken_1',
    )
  })

  it('says the account has no access to the app, until the next answer', () => {
    const { result } = mount()

    act(() =>
      result.current.fail(apiFailure(403, 'access.forbidden', 'Forbidden')),
    )

    expect(result.current.message).toBe(messages.iam.signIn.noAccess)
    expect(result.current.denied).toBe(true)

    act(() => result.current.clear())
    expect(result.current.denied).toBe(false)
  })

  it('takes the way out back with the next answer', () => {
    const { result } = mount()

    act(() => result.current.fail(ENDED))
    act(() =>
      result.current.fail(apiFailure(401, 'iam.invalid_credentials', 'No')),
    )
    expect(result.current.onSignInAgain).toBeUndefined()

    act(() => result.current.clear())
    expect(result.current.message).toBeUndefined()
  })
})
