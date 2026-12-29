// turystack:file-if sign_in_code
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch'

import { UserCodeSignInForm } from './user-code-sign-in-form'
import { RESEND_COUNTDOWN_SECONDS } from '__SCOPE__/web-ui'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { sendCode } from '@/~sdk/session/send-code'
import { signInWithCode } from '@/~sdk/session/sign-in-with-code'
import messages from '@/i18n/__BASE_LOCALE__/index'

const auth = vi.hoisted(() => ({
  requestCode: vi.fn(),
  signInWithCode: vi.fn(),
}))

// turystack:if !sign_in_password && sign_up_form
vi.mock('__SCOPE__/oauth-clients', async (importOriginal) => ({
  ...(await importOriginal<typeof import('__SCOPE__/oauth-clients')>()),
  opensSignUp: () => true,
}))

// turystack:end
answerWith(sendCode, auth.requestCode)

answerWith(signInWithCode, auth.signInWithCode)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
  },
}))

const copy = messages.iam.code
// turystack:if phone_proof
const contact = messages.iam.signIn.identifier.__CODE_SIGN_IN_CONTACT__
// turystack:else
const contact = copy.email
// turystack:end

class NoResize {
  disconnect() {
    return undefined
  }

  observe() {
    return undefined
  }

  unobserve() {
    return undefined
  }
}

function nothingThere() {
  return null
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', NoResize)
  document.elementFromPoint = nothingThere
})

/** The clock runs on its own, and the person's clicks move it along. */
function runTheClock() {
  vi.useFakeTimers({
    shouldAdvanceTime: true,
  })

  return userEvent.setup({
    advanceTimers: vi.advanceTimersByTime,
  })
}

async function waitOutTheCountdown(seconds = RESEND_COUNTDOWN_SECONDS) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(seconds * 1000)
  })
}

function resendIn(time: string) {
  return copy.resendIn.replace('{time}', time)
}

function mount(transactionId: string) {
  const onSignedIn = vi.fn()
// turystack:if sign_in_password
  const onUsePassword = vi.fn()
// turystack:end
// turystack:if !sign_in_password && sign_up_form
  const onSignUp = vi.fn()
// turystack:end
  const view = renderWithProviders(
    <UserCodeSignInForm
      clientId="__PRODUCT_APP__"
      onSignedIn={onSignedIn}
// turystack:if sign_in_password
      onUsePassword={onUsePassword}
// turystack:end
// turystack:if !sign_in_password && sign_up_form
      onSignUp={onSignUp}
// turystack:end
      transactionId={transactionId}
    />,
  )

  return {
    container: view.container,
    onSignedIn,
// turystack:if sign_in_password
    onUsePassword,
// turystack:end
// turystack:if !sign_in_password && sign_up_form
    onSignUp,
// turystack:end
  }
}

async function requestFor(__IDENTIFIER__: string, user = userEvent.setup()) {
  await user.type(
    screen.getByRole('textbox', {
      name: contact.label,
    }),
    __IDENTIFIER__,
  )
  await user.click(
    screen.getByRole('button', {
      name: copy.send,
    }),
  )

  return user
}

async function enter(user: ReturnType<typeof userEvent.setup>, code: string) {
  await user.type(
    await screen.findByRole('textbox', {
      name: copy.code.label,
    }),
    code,
  )
  await user.click(
    screen.getByRole('button', {
      name: copy.submit,
    }),
  )
}

describe('the code sign-in form', () => {
  it('asks for the application when there is no transaction', () => {
    mount('')

    expect(
      screen.getByText(messages.iam.signIn.missingTransaction),
    ).toBeDefined()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('asks for a sign-in code, then signs in with it and hands the redirect up', async () => {
    auth.requestCode.mockImplementation(() =>
      Promise.resolve(makeCodeDispatch()),
    )
    auth.signInWithCode.mockResolvedValue({
      next_action: {
        type: 'redirect',
        url: 'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      },
    })
    const { onSignedIn } = mount('tx_1')

    const user = await requestFor('__CODE_SIGN_IN_VALUE__')

    await vi.waitFor(() => {
      expect(auth.requestCode.mock.calls[0]?.[0].body).toEqual({
        __IDENTIFIER__: '__CODE_SIGN_IN_VALUE__',
        purpose: 'sign_in',
        // turystack:if sign_up_code
        transaction_id: 'tx_1',
        // turystack:end
      })
    })

    await enter(user, '123456')

    await vi.waitFor(() => {
      expect(auth.signInWithCode.mock.calls[0]?.[0].body).toEqual({
        code: '123456',
        __IDENTIFIER__: '__CODE_SIGN_IN_VALUE__',
        transaction_id: 'tx_1',
      })
    })
    await vi.waitFor(() => {
      expect(onSignedIn).toHaveBeenCalledWith(
        'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      )
    })
  })

  it('shows an example of the address, then of the code, with the rule the code hides', async () => {
    auth.requestCode.mockImplementation(() =>
      Promise.resolve(makeCodeDispatch()),
    )
    mount('tx_1')

    expect(
      screen
        .getByRole('textbox', {
          name: contact.label,
        })
        .getAttribute('placeholder'),
    ).toBe(contact.placeholder)

    await requestFor('__CODE_SIGN_IN_VALUE__')

    expect(await screen.findByText(copy.code.hint)).toBeDefined()
  })

  it('refuses an address that is not one, without asking the API', async () => {
    mount('tx_1')

    await requestFor('not-an-email')

    expect(await screen.findByText(contact.invalid)).toBeDefined()
    expect(auth.requestCode).not.toHaveBeenCalled()
  })

  it('shows a refused code in its own words and stays on the code', async () => {
    auth.requestCode.mockImplementation(() =>
      Promise.resolve(makeCodeDispatch()),
    )
    auth.signInWithCode.mockRejectedValue(
      apiFailure(401, 'iam.invalid_code', 'Invalid code'),
    )
    const { onSignedIn } = mount('tx_1')

    await enter(await requestFor('__CODE_SIGN_IN_VALUE__'), '654321')

    expect(
      await screen.findByText(messages.iam.errors.invalid_code),
    ).toBeDefined()
    expect(onSignedIn).not.toHaveBeenCalled()
  })

  it('holds the new code behind the countdown, then sends it and starts over', async () => {
    auth.requestCode.mockImplementation(() =>
      Promise.resolve(makeCodeDispatch()),
    )
    mount('tx_1')

    const user = await requestFor('__CODE_SIGN_IN_VALUE__', runTheClock())

    expect(
      (
        await screen.findByRole('button', {
          name: resendIn('1:00'),
        })
      ).hasAttribute('disabled'),
    ).toBe(true)

    await waitOutTheCountdown(15)

    expect(
      screen.getByRole('button', {
        name: resendIn('0:45'),
      }),
    ).toBeDefined()

    await waitOutTheCountdown(RESEND_COUNTDOWN_SECONDS - 15)
    await user.click(
      screen.getByRole('button', {
        name: copy.resend,
      }),
    )

    await vi.waitFor(() => {
      expect(auth.requestCode).toHaveBeenCalledTimes(2)
    })
    expect(
      await screen.findByRole('button', {
        name: resendIn('1:00'),
      }),
    ).toBeDefined()
  })

  it('sends a new code to the same address, and goes back to the address on request', async () => {
    auth.requestCode.mockImplementation(() =>
      Promise.resolve(makeCodeDispatch()),
    )
    mount('tx_1')

    const user = await requestFor('__CODE_SIGN_IN_VALUE__', runTheClock())

    await screen.findByRole('button', {
      name: resendIn('1:00'),
    })
    await waitOutTheCountdown()
    await user.click(
      await screen.findByRole('button', {
        name: copy.resend,
      }),
    )

    await vi.waitFor(() => {
      expect(auth.requestCode).toHaveBeenCalledTimes(2)
    })
    expect(auth.requestCode.mock.lastCall?.[0].body).toEqual({
      __IDENTIFIER__: '__CODE_SIGN_IN_VALUE__',
      purpose: 'sign_in',
      // turystack:if sign_up_code
      transaction_id: 'tx_1',
      // turystack:end
    })

    await user.click(
      screen.getByRole('button', {
        name: copy.change__Identifier__,
      }),
    )

    expect(
      screen.getByRole('textbox', {
        name: contact.label,
      }),
    ).toBeDefined()
  })

  it('says a refused request for a code above the address, and stays on it', async () => {
    auth.requestCode.mockRejectedValue(
      apiFailure(429, 'iam.otp_limit_exceeded', 'Too many codes'),
    )
    mount('tx_1')

    await requestFor('__CODE_SIGN_IN_VALUE__')

    expect(
      await screen.findByText(messages.iam.errors.otp_limit_exceeded),
    ).toBeDefined()
    expect(
      screen.getByRole('textbox', {
        name: contact.label,
      }),
    ).toBeDefined()
  })

  it('says a refused new code above the code, and keeps the code step', async () => {
    auth.requestCode
      .mockResolvedValueOnce({
        sent: true,
      })
      .mockRejectedValueOnce(
        apiFailure(429, 'iam.otp_limit_exceeded', 'Too many codes'),
      )
    mount('tx_1')

    const user = await requestFor('__CODE_SIGN_IN_VALUE__', runTheClock())

    await screen.findByRole('button', {
      name: resendIn('1:00'),
    })
    await waitOutTheCountdown()
    await user.click(
      await screen.findByRole('button', {
        name: copy.resend,
      }),
    )

    expect(
      await screen.findByText(messages.iam.errors.otp_limit_exceeded),
    ).toBeDefined()
    expect(
      screen.getByRole('textbox', {
        name: copy.code.label,
      }),
    ).toBeDefined()
  })

  it('says the code expired once it did, and takes it back with a new one', async () => {
    auth.requestCode.mockImplementation(() =>
      Promise.resolve(makeCodeDispatch()),
    )
    mount('tx_1')

    const user = await requestFor('__CODE_SIGN_IN_VALUE__', runTheClock())

    await screen.findByText(copy.code.hint)
    await waitOutTheCountdown(10 * 60)
    expect(screen.getByText(messages.app.codeExpired)).toBeDefined()

    await user.click(
      screen.getByRole('button', {
        name: copy.resend,
      }),
    )
    expect(await screen.findByText(copy.code.hint)).toBeDefined()
    expect(screen.queryByText(messages.app.codeExpired)).toBeNull()
  })

  it('holds the resend for the wait its refusal asked for, and keeps the submit free', async () => {
    auth.requestCode
      .mockImplementationOnce(() => Promise.resolve(makeCodeDispatch()))
      .mockRejectedValueOnce(
        apiFailure(429, 'iam.otp_limit_exceeded', 'Too many codes', {
          retry_after: 300,
        }),
      )
    mount('tx_1')

    const user = await requestFor('__CODE_SIGN_IN_VALUE__', runTheClock())

    await screen.findByText(copy.code.hint)
    await waitOutTheCountdown()
    await user.click(
      screen.getByRole('button', {
        name: copy.resend,
      }),
    )

    expect(
      await screen.findByRole('button', {
        name: resendIn('5:00'),
      }),
    ).toBeDefined()
    expect(
      screen
        .getByRole('button', {
          name: copy.submit,
        })
        .getAttribute('aria-disabled'),
    ).not.toBe('true')
  })

  it('asks for the six digits before it signs in', async () => {
    auth.requestCode.mockImplementation(() =>
      Promise.resolve(makeCodeDispatch()),
    )
    mount('tx_1')

    await enter(await requestFor('__CODE_SIGN_IN_VALUE__'), '12')

    expect(await screen.findByText(copy.code.invalid)).toBeDefined()
    expect(auth.signInWithCode).not.toHaveBeenCalled()
  })

  it('reports a failure nobody expected and says it in a toast', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    auth.requestCode.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
    )

    mount('tx_1')
    await requestFor('__CODE_SIGN_IN_VALUE__')

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        messages.app.errors.service_unavailable,
      )
    })
    expect(console.error).toHaveBeenCalledWith('[report]', {
      code: 'SERVICE_UNAVAILABLE',
      name: 'ApiError',
      statusCode: 503,
    })
  })

// turystack:if sign_in_password
  it('hands the way back to the password up to the route', async () => {
    const user = userEvent.setup()
    const { onUsePassword } = mount('tx_1')

    await user.click(
      screen.getByRole('button', {
        name: copy.usePassword,
      }),
    )

    expect(onUsePassword).toHaveBeenCalledTimes(1)
  })

// turystack:end
// turystack:if !sign_in_password && sign_up_form
  it('hands the way to the sign-up up to the route', async () => {
    const user = userEvent.setup()
    const { onSignUp } = mount('tx_1')

    await user.click(
      await screen.findByRole('button', {
        name: messages.iam.signIn.signUp,
      }),
    )

    expect(onSignUp).toHaveBeenCalledTimes(1)
  })

// turystack:end
  it('has no accessibility violations on the code step @axe-clean', async () => {
    auth.requestCode.mockImplementation(() =>
      Promise.resolve(makeCodeDispatch()),
    )
    const { container } = mount('tx_1')

    await requestFor('__CODE_SIGN_IN_VALUE__')
    await screen.findByRole('textbox', {
      name: copy.code.label,
    })

    expect(await axe(container)).toHaveNoViolations()
  })
})
