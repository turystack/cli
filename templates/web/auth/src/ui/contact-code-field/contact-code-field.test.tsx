// turystack:file-if contact_code
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import messages from '@/i18n/__BASE_LOCALE__/index'
import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch'
import { ContactCodeField } from '@/ui/contact-code-field/contact-code-field'

const copy = messages.iam.signUp.code
const CONTACT = '__SIGN_UP_CONTACT__'

function mount(sentCode = makeCodeDispatch(), invalid = false) {
  const onRefused = vi.fn()
  const onSendAgain = vi.fn()

  renderWithProviders(
    <ContactCodeField
      contact={CONTACT}
      invalid={invalid}
      label="Code"
      onChange={vi.fn()}
      onRefused={onRefused}
      onSendAgain={onSendAgain}
      sentCode={sentCode}
      value=""
    />,
  )

  return {
    onRefused,
    onSendAgain,
  }
}

const waited = {
  ...makeCodeDispatch(),
  resend_available_at: new Date(Date.now() - 1_000).toISOString(),
}

describe('ContactCodeField', () => {
  it('sends another code to its contact once the wait is over', async () => {
    const { onSendAgain } = mount(waited)

    onSendAgain.mockResolvedValue(makeCodeDispatch())
    await userEvent.setup().click(
      screen.getByRole('button', {
        name: copy.resend,
      }),
    )

    expect(onSendAgain).toHaveBeenCalledWith(CONTACT)
    expect(
      screen.queryByRole('button', {
        name: copy.resend,
      }),
    ).toBeNull()
  })

  it('hands up the refusal of another code', async () => {
    const { onRefused, onSendAgain } = mount(waited)
    const refusal = apiFailure(429, 'iam.otp_limit_exceeded', 'Too many codes')

    onSendAgain.mockRejectedValue(refusal)
    await userEvent.setup().click(
      screen.getByRole('button', {
        name: copy.resend,
      }),
    )

    await vi.waitFor(() => {
      expect(onRefused).toHaveBeenCalledWith(refusal)
    })
  })

  it('marks the field of a wrong code, and says why @state-exposed', () => {
    mount(makeCodeDispatch(), true)

    expect(screen.getByRole('textbox').getAttribute('aria-invalid')).toBe(
      'true',
    )
    expect(screen.getByText(copy.invalid)).toBeDefined()
  })

  it('says a code that lapsed before a code that is wrong @compound-state', () => {
    mount(
      {
        ...waited,
        expires_at: new Date(Date.now() - 1_000).toISOString(),
      },
      true,
    )

    expect(screen.getByText(messages.app.codeExpired)).toBeDefined()
    expect(screen.queryByText(copy.invalid)).toBeNull()
  })
})
