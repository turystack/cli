// turystack:file-if sign_in_password
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch'

import { UserPasswordResetForm } from './user-password-reset-form'
import { RESEND_COUNTDOWN_SECONDS } from '__SCOPE__/web-ui'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { sendCode } from '@/~sdk/session/send-code'
import { resetPassword } from '@/~sdk/user/reset-password'
import messages from '@/i18n/__BASE_LOCALE__/index'

const requestCode = vi.fn()
const reset = vi.fn()

answerWith(sendCode, requestCode)

answerWith(resetPassword, reset)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.reset
// turystack:if phone_proof
const contact = messages.iam.signIn.identifier.__SIGN_IN_CONTACT__
// turystack:end
const STRONG = 'Vermelho-Girassol-1987'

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

async function waitOutTheCountdown(seconds = RESEND_COUNTDOWN_SECONDS) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(seconds * 1000)
  })
}

function resendIn(time: string) {
  return copy.resendIn.replace('{time}', time)
}

function mount(transactionId = 'tx_1') {
  const onReset = vi.fn()
  const onSignIn = vi.fn()
  const view = renderWithProviders(
    <UserPasswordResetForm
      clientId="__PRODUCT_APP__"
      onReset={onReset}
      onSignIn={onSignIn}
      transactionId={transactionId}
    />,
  )

  return {
    ...view,
    onReset,
    onSignIn,
  }
}

async function askForCode(user: ReturnType<typeof userEvent.setup>) {
  requestCode.mockImplementation(() => Promise.resolve(makeCodeDispatch()))
  await user.type(
    screen.getByRole('textbox', {
      // turystack:if phone_proof
      name: contact.label,
      // turystack:else
      name: copy.email,
      // turystack:end
    }),
    '__SIGN_IN_VALUE__',
  )
  await user.click(
    screen.getByRole('button', {
      name: copy.send,
    }),
  )
}

async function choose(
  user: ReturnType<typeof userEvent.setup>,
  password: string,
  again = password,
) {
  await user.type(
    await screen.findByRole('textbox', {
      name: copy.code,
    }),
    '482913',
  )
  // A password arrives whole, as a manager fills it: typed a key at a time,
  // twenty-odd keystrokes per field each re-validate the form, and under a
  // loaded machine the case ran past its five seconds.
  await user.click(screen.getByLabelText(copy.password))
  await user.paste(password)
  await user.click(screen.getByLabelText(copy.confirmation))
  await user.paste(again)
  await user.click(
    screen.getByRole('button', {
      name: copy.submit,
    }),
  )
}

describe('the password reset form', () => {
  it('says to open it from the application when there is no sign-in to complete', () => {
    mount('')

    expect(
      screen.getByText(messages.iam.signIn.missingTransaction),
    ).toBeDefined()
  })

  it('sends a code, then resets with it and hands the redirect up', async () => {
    const user = userEvent.setup()

    reset.mockResolvedValue({
      next_action: {
        type: 'redirect',
        url: 'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      },
    })

    const { onReset } = mount()

    await askForCode(user)
    await choose(user, STRONG)

    await vi.waitFor(() => {
      expect(reset.mock.calls[0]?.[0].body).toEqual({
        code: '482913',
        __IDENTIFIER__: '__SIGN_IN_VALUE__',
        password: STRONG,
        transaction_id: 'tx_1',
      })
    })
    expect(onReset).toHaveBeenCalledWith(
      'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
    )
  })

  it('asks for the reset code by the purpose it serves', async () => {
    const user = userEvent.setup()

    mount()

    await askForCode(user)

    await vi.waitFor(() => {
      expect(requestCode.mock.calls[0]?.[0].body).toEqual({
        __IDENTIFIER__: '__SIGN_IN_VALUE__',
        purpose: 'password_reset',
        // turystack:if sign_up_code
        transaction_id: 'tx_1',
        // turystack:end
      })
    })
  })

  it('shows an example of each format, and the rules the code and the passwords hide', async () => {
    const user = userEvent.setup()

    mount()

    expect(
      screen
        .getByRole('textbox', {
          // turystack:if phone_proof
          name: contact.label,
          // turystack:else
          name: copy.email,
          // turystack:end
        })
        .getAttribute('placeholder'),
    // turystack:if phone_proof
    ).toBe(contact.placeholder)
    // turystack:else
    ).toBe(copy.emailPlaceholder)
    // turystack:end

    await askForCode(user)

    expect(await screen.findByText(copy.codeHint)).toBeDefined()
    expect(screen.queryByText(copy.passwordHint)).toBeNull()
    expect(screen.getByText(copy.confirmationHint)).toBeDefined()
    expect(
      screen.getByLabelText(copy.password).getAttribute('placeholder'),
    ).toBe(copy.passwordPlaceholder)
  })

  it('shows a refused code in its own words and stays on the code', async () => {
    const user = userEvent.setup()

    reset.mockRejectedValue(apiFailure(401, 'iam.invalid_code', 'Invalid'))

    mount()

    await askForCode(user)
    await choose(user, STRONG)

    expect(
      await screen.findByText(messages.iam.errors.invalid_code),
    ).toBeDefined()
  })

  it('says too many attempts in its words, never a generic failure', async () => {
    const user = userEvent.setup()

    reset.mockRejectedValue(
      apiFailure(429, 'rate_limit.exceeded', 'Too Many Requests'),
    )

    mount()

    await askForCode(user)
    await choose(user, STRONG)

    expect(
      await screen.findByText(messages.rate_limit.errors.exceeded),
    ).toBeDefined()
  })

  it('refuses two passwords that differ, without asking the API', async () => {
    const user = userEvent.setup()

    mount()

    await askForCode(user)
    await choose(user, STRONG, `${STRONG}!`)

    expect(await screen.findByText(copy.mismatch)).toBeDefined()
    expect(reset).not.toHaveBeenCalled()
  })

  it('goes back to sign-in on request', async () => {
    const user = userEvent.setup()
    const { onSignIn } = mount()

    await user.click(
      screen.getByRole('button', {
        name: copy.backToSignIn,
      }),
    )

    expect(onSignIn).toHaveBeenCalledTimes(1)
  })

  it('says a refused request for a code above the address, and stays on it', async () => {
    const user = userEvent.setup()

    mount()
    requestCode.mockRejectedValue(
      apiFailure(429, 'iam.otp_limit_exceeded', 'Too many codes'),
    )
    await user.type(
      screen.getByRole('textbox', {
        // turystack:if phone_proof
        name: contact.label,
        // turystack:else
        name: copy.email,
        // turystack:end
      }),
      '__SIGN_IN_VALUE__',
    )
    await user.click(
      screen.getByRole('button', {
        name: copy.send,
      }),
    )

    expect(
      await screen.findByText(messages.iam.errors.otp_limit_exceeded),
    ).toBeDefined()
  })

  it('holds the new code behind the countdown, sends it, says so, starts over, and says a refusal of it', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
    })

    const user = userEvent.setup({
      advanceTimers: vi.advanceTimersByTime,
    })

    mount()
    await askForCode(user)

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
      expect(toast.success).toHaveBeenCalledWith(copy.resent)
    })
    expect(
      await screen.findByRole('button', {
        name: resendIn('1:00'),
      }),
    ).toBeDefined()

    requestCode.mockRejectedValue(
      apiFailure(429, 'iam.otp_limit_exceeded', 'Too many codes'),
    )
    await waitOutTheCountdown()
    await user.click(
      screen.getByRole('button', {
        name: copy.resend,
      }),
    )

    expect(
      await screen.findByText(messages.iam.errors.otp_limit_exceeded),
    ).toBeDefined()
    expect(
      screen.getByRole('button', {
        name: copy.resend,
      }),
    ).toBeDefined()
  })

  it('goes back to the address to use another one', async () => {
    const user = userEvent.setup()

    mount()
    await askForCode(user)
    await user.click(
      await screen.findByRole('button', {
        name: copy.change__Identifier__,
      }),
    )

    expect(
      screen.getByRole('textbox', {
        // turystack:if phone_proof
        name: contact.label,
        // turystack:else
        name: copy.email,
        // turystack:end
      }),
    ).toBeDefined()
  })

  it('asks for the six digits and a strong password before it resets', async () => {
    const user = userEvent.setup()

    mount()
    await askForCode(user)
    await user.type(
      await screen.findByRole('textbox', {
        name: copy.code,
      }),
      '12',
    )
    await user.click(screen.getByLabelText(copy.password))
    await user.paste('short')
    await user.click(screen.getByLabelText(copy.confirmation))
    await user.paste('short')
    await user.click(
      screen.getByRole('button', {
        name: copy.submit,
      }),
    )

    expect(await screen.findByText(copy.codeInvalid)).toBeDefined()
    expect(screen.getAllByText(copy.passwordHint).length).toBeGreaterThan(0)
    expect(reset).not.toHaveBeenCalled()
  })

  it('has no accessibility violations on the code step @axe-clean', async () => {
    const user = userEvent.setup()
    const { container } = mount()

    await askForCode(user)
    await screen.findByRole('textbox', {
      name: copy.code,
    })

    expect(await axe(container)).toHaveNoViolations()
  })
})
