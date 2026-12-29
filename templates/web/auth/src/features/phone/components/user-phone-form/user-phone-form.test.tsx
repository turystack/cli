// turystack:file-if phone_required
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

// turystack:if sign_up_phone_code
import { answerWith } from '__SCOPE__/web-ui/testing'
import { sendCode } from '@/~sdk/session/send-code'
// turystack:end
import { UserPhoneForm } from '@/features/phone/components/user-phone-form/user-phone-form'
import messages from '@/i18n/__BASE_LOCALE__/index'
// turystack:if sign_up_phone_code
import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch'
// turystack:end

const copy = messages.iam.phone
const onSubmit = vi.fn()
// turystack:if sign_up_phone_code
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
// turystack:if sign_up_phone_code
  vi.stubGlobal('ResizeObserver', NoResize)
  document.elementFromPoint = nothingThere
  send.mockReset()
  send.mockImplementation(() => Promise.resolve(makeCodeDispatch()))
// turystack:end
})

async function submitPhone() {
  const user = userEvent.setup()

  renderWithProviders(
    <UserPhoneForm
      clientId="__PRODUCT_APP__"
      onSubmit={onSubmit}
// turystack:if sign_up_phone_code
      transactionId="tx_1"
// turystack:end
    />,
  )
  await user.type(
    screen.getByRole('textbox', {
      name: copy.label,
    }),
    '+5511998877665',
  )
  await user.click(
    screen.getByRole('button', {
      name: copy.submit,
    }),
  )

  return user
}
// turystack:if sign_up_phone_code

async function submitCode(user: ReturnType<typeof userEvent.setup>) {
  await user.type(
    await screen.findByRole('textbox', {
      name: code.phone,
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

describe('UserPhoneForm', () => {
// turystack:if sign_up_phone_code
  it('sends a code to the phone, and hands both up', async () => {
    onSubmit.mockResolvedValue(undefined)

    await submitCode(await submitPhone())

    expect(send).toHaveBeenCalledExactlyOnceWith({
      body: {
        identifier: '+5511998877665',
        purpose: 'sign_up',
        transaction_id: 'tx_1',
      },
    })
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        phone: '+5511998877665',
        phone_code: '482913',
      })
    })
  })

// turystack:else
  it('hands the phone up as the API takes it', async () => {
    onSubmit.mockResolvedValue(undefined)

    await submitPhone()

    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        phone: '+5511998877665',
      })
    })
  })

// turystack:end
  it('says the refusal of what follows in the words of the API', async () => {
    onSubmit.mockRejectedValue(
      apiFailure(409, 'iam.already_registered', 'Already registered'),
    )

// turystack:if sign_up_phone_code
    await submitCode(await submitPhone())
// turystack:else
    await submitPhone()
// turystack:end

    expect(
      await screen.findByText(messages.iam.errors.already_registered),
    ).toBeDefined()
  })
})
