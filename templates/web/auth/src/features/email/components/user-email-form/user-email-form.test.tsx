// turystack:file-if account_form && invitation_email
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

// turystack:if invitation_email_code
import { answerWith } from '__SCOPE__/web-ui/testing'
import { sendCode } from '@/~sdk/session/send-code'
// turystack:end
import { UserEmailForm } from '@/features/email/components/user-email-form/user-email-form'
import messages from '@/i18n/__BASE_LOCALE__/index'
// turystack:if invitation_email_code
import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch'
// turystack:end

const copy = messages.iam.email
const onSubmit = vi.fn()
// turystack:if invitation_email_code
const code = messages.iam.signUp.code
const send = vi.fn()

answerWith(sendCode, send)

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
// turystack:end

beforeEach(() => {
  onSubmit.mockReset()
// turystack:if invitation_email_code
  vi.stubGlobal('ResizeObserver', NoResize)
  document.elementFromPoint = nothingThere
  send.mockReset()
  send.mockImplementation(() => Promise.resolve(makeCodeDispatch()))
// turystack:end
})

async function submitEmail() {
  const user = userEvent.setup()

  renderWithProviders(
    <UserEmailForm
      clientId="__PRODUCT_APP__"
      onSubmit={onSubmit}
// turystack:if invitation_email_code
      transactionId="tx_1"
// turystack:end
    />,
  )
  await user.type(
    screen.getByRole('textbox', {
      name: copy.label,
    }),
    'bia@acme.test',
  )
  await user.click(
    screen.getByRole('button', {
      name: copy.submit,
    }),
  )

  return user
}
// turystack:if invitation_email_code

async function submitCode(user: ReturnType<typeof userEvent.setup>) {
  await user.type(
    await screen.findByRole('textbox', {
      name: code.email,
    }),
    '482913',
  )
  await user.click(
    screen.getByRole('button', {
      name: code.submit,
    }),
  )
}
// turystack:end

describe('UserEmailForm', () => {
// turystack:if invitation_email_code
  it('sends a code to the email, and hands both up', async () => {
    onSubmit.mockResolvedValue(undefined)

    await submitCode(await submitEmail())

    expect(send).toHaveBeenCalledExactlyOnceWith({
      body: {
        identifier: 'bia@acme.test',
        purpose: 'sign_up',
        transaction_id: 'tx_1',
      },
    })
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        email: 'bia@acme.test',
        email_code: '482913',
      })
    })
  })

// turystack:else
  it('hands the email up as the API takes it', async () => {
    onSubmit.mockResolvedValue(undefined)

    await submitEmail()

    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        email: 'bia@acme.test',
      })
    })
  })

// turystack:end
  it('says the refusal of what follows in the words of the API', async () => {
    onSubmit.mockRejectedValue(
      apiFailure(409, 'iam.already_registered', 'Already registered'),
    )

// turystack:if invitation_email_code
    await submitCode(await submitEmail())
// turystack:else
    await submitEmail()
// turystack:end

    expect(
      await screen.findByText(messages.iam.errors.already_registered),
    ).toBeDefined()
  })
})
