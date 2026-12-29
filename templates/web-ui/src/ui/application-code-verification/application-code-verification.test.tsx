import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import {
  apiFailure,
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'
import { useComponentMessages } from '@turystack/react-i18n'
import { MailIcon } from '@turystack/react-icons'
import { Typography, toast } from '@turystack/react-ui'

import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch.js'
import { RESEND_COUNTDOWN_SECONDS } from '@/hooks/use-resend-countdown/use-resend-countdown.constants.js'
import { reportError } from '@/support/report-error/report-error.js'
import { messages } from '@/support/test/messages.js'
import { ApplicationCodeVerification } from '@/ui/application-code-verification/application-code-verification.js'

vi.mock('@/support/report-error/report-error.js', () => ({
  reportError: vi.fn(),
}))

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.app.codeVerification
const TARGET = 'ana@acme.test'

/** The code field measures itself; jsdom has nothing to measure with. */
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

const dismiss = vi.fn()
const requestTarget = vi.fn(() => Promise.resolve<string | undefined>(TARGET))
const sendCode = vi.fn(() => Promise.resolve(makeCodeDispatch()))
const submitCode = vi.fn(() => new Promise<unknown>(() => undefined))

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', NoResize)
  document.elementFromPoint = nothingThere
})

function mount(requestDirty = false) {
  return renderWithProviders(
    <ApplicationCodeVerification
      description="Confirm this address reaches you."
      highlights={[
        'Get back in with a code',
        'Hear about changes',
      ]}
      mark={<MailIcon size={20} />}
      notSent="The code was not sent"
      notVerified="The contact was not verified"
      onDismiss={dismiss}
      onRequestTarget={requestTarget}
      onSendCode={sendCode}
      onSubmitCode={submitCode}
      open
      request={<Typography>{TARGET}</Typography>}
      requestDirty={requestDirty}
      submit="Verify"
      title="Verify your email"
      verifiedDescription="Recovery codes reach you here."
      verifiedTitle="Your email is verified"
    />,
  )
}

async function dialog() {
  return screen.findByRole('dialog', {
    name: 'Verify your email',
  })
}

async function toCodeStep(user: ReturnType<typeof userEvent.setup>) {
  const opened = await dialog()

  await user.click(
    within(opened).getByRole('button', {
      name: copy.send,
    }),
  )

  return within(opened).findByRole('textbox', {
    name: copy.code,
  })
}

describe('ApplicationCodeVerification', () => {
  it('opens on the address: the icon header, why, the two steps, what it gives, Send code and Cancel', async () => {
    mount()

    const opened = within(await dialog())

    expect(opened.getByText('Confirm this address reaches you.')).toBeDefined()
    expect(opened.getByText(copy.requestStep)).toBeDefined()
    expect(opened.getByText(copy.codeStep)).toBeDefined()
    expect(opened.getByText(TARGET)).toBeDefined()
    expect(opened.getByText('Get back in with a code')).toBeDefined()
    expect(opened.getByText('Hear about changes')).toBeDefined()
    expect(
      opened.getByRole('button', {
        name: copy.send,
      }),
    ).toBeDefined()
    expect(
      opened.getByRole('button', {
        name: copy.cancel,
      }),
    ).toBeDefined()
    expect(opened.queryByRole('textbox')).toBeNull()
  })

  it('sends the code to the address, then says where it went with the six cells and an inert Verify', async () => {
    const user = userEvent.setup()

    mount()

    const code = await toCodeStep(user)
    const opened = within(await dialog())

    expect(requestTarget).toHaveBeenCalled()
    expect(sendCode).toHaveBeenCalledWith(TARGET)
    expect(opened.getByText(copy.sentTo)).toBeDefined()
    expect(opened.getByText(TARGET)).toBeDefined()
    expect(code).toBeDefined()
    expect(
      opened
        .getByRole('button', {
          name: 'Verify',
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
    expect(opened.getByText(copy.tip)).toBeDefined()
  })

  it('stays on the address while the first step refuses what was typed', async () => {
    const user = userEvent.setup()

    requestTarget.mockResolvedValueOnce(undefined)
    mount()

    const opened = within(await dialog())

    await user.click(
      opened.getByRole('button', {
        name: copy.send,
      }),
    )

    expect(sendCode).not.toHaveBeenCalled()
    expect(opened.queryByRole('textbox')).toBeNull()
  })

  it('checks the code on its own once the six digits are in, then says the address is proved', async () => {
    const user = userEvent.setup()

    submitCode.mockResolvedValueOnce(undefined)
    mount()

    await user.type(await toCodeStep(user), '482913')

    await vi.waitFor(() => {
      expect(submitCode).toHaveBeenCalledWith('482913', TARGET)
    })

    const opened = within(await dialog())

    expect(await opened.findByText('Your email is verified')).toBeDefined()
    expect(opened.getByText('Recovery codes reach you here.')).toBeDefined()
    expect(opened.getByText(TARGET)).toBeDefined()
    expect(toast.success).not.toHaveBeenCalled()

    await user.click(
      opened.getByRole('button', {
        name: copy.done,
      }),
    )

    expect(dismiss).toHaveBeenCalled()
  })

  it('holds "Resend code" behind the countdown, then sends again and starts it over', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
    })

    const user = userEvent.setup({
      advanceTimers: vi.advanceTimersByTime,
    })

    mount()
    await toCodeStep(user)

    const opened = within(await dialog())
    const waiting = opened.getByRole('button', {
      name: copy.resendIn.replace('{time}', '1:00'),
    })

    expect(waiting.hasAttribute('disabled')).toBe(true)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000)
    })

    expect(
      opened.getByRole('button', {
        name: copy.resendIn.replace('{time}', '0:45'),
      }),
    ).toBeDefined()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(
        (RESEND_COUNTDOWN_SECONDS - 15) * 1000,
      )
    })

    await user.click(
      opened.getByRole('button', {
        name: copy.resend,
      }),
    )

    await vi.waitFor(() => {
      expect(sendCode).toHaveBeenCalledTimes(2)
    })
    expect(
      await opened.findByRole('button', {
        name: copy.resendIn.replace('{time}', '1:00'),
      }),
    ).toBeDefined()
  })

  it('shows a refused code in the dialog, in its words, clears the cells, and no toast', async () => {
    const user = userEvent.setup()

    submitCode.mockRejectedValueOnce(
      apiFailure(400, 'iam.verification_failed', 'Invalid code'),
    )
    mount()

    const code = await toCodeStep(user)

    await user.type(code, '000000')

    const opened = within(await dialog())

    expect(
      await opened.findByText(messages.iam.errors.verification_failed),
    ).toBeDefined()
    expect(opened.queryByText('Your email is verified')).toBeNull()
    await vi.waitFor(() => {
      expect((code as HTMLInputElement).value).toBe('')
    })
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('says a send that failed unexpectedly in a toast, and reports it', async () => {
    const user = userEvent.setup()
    const failure = apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable')

    sendCode.mockRejectedValueOnce(failure)
    mount()

    await user.click(
      within(await dialog()).getByRole('button', {
        name: copy.send,
      }),
    )

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('The code was not sent', {
        description: messages.app.errors.service_unavailable,
      })
    })
    expect(reportError).toHaveBeenCalledWith(failure)
    expect(within(await dialog()).queryByRole('textbox')).toBeNull()
  })

  it('asks before closing with a code half typed', async () => {
    const unsaved = renderHookWithProviders(() => useComponentMessages()).result
      .current.unsaved
    const user = userEvent.setup()

    mount()

    await user.type(await toCodeStep(user), '48')
    await user.keyboard('{Escape}')

    expect(await screen.findByText(unsaved.title)).toBeDefined()
    expect(dismiss).not.toHaveBeenCalled()
  })

  it('asks before closing with the first step typed in', async () => {
    const unsaved = renderHookWithProviders(() => useComponentMessages()).result
      .current.unsaved
    const user = userEvent.setup()

    mount(true)

    await user.click(
      within(await dialog()).getByRole('button', {
        name: copy.cancel,
      }),
    )

    expect(await screen.findByText(unsaved.title)).toBeDefined()
    expect(dismiss).not.toHaveBeenCalled()
  })

  it('closes at once when nothing was typed', async () => {
    const user = userEvent.setup()

    mount()

    await user.click(
      within(await dialog()).getByRole('button', {
        name: copy.cancel,
      }),
    )

    expect(dismiss).toHaveBeenCalled()
  })

  it('has no accessibility violations on either step @axe-clean', async () => {
    const user = userEvent.setup()

    mount()

    expect(await axe(await dialog())).toHaveNoViolations()

    await toCodeStep(user)

    expect(await axe(await dialog())).toHaveNoViolations()
  })
})
