// turystack:file-if sign_up_email_code || sign_up_phone_code && sign_up_form
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'

import { UserSignUpCodeForm } from './user-sign-up-code-form'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { signUp } from '@/~sdk/user/sign-up'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch'

const attempt = vi.fn()

answerWith(signUp, attempt)

const copy = messages.iam.signUp.code
const CALLBACK =
  'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc'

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

describe('the codes that open an account', () => {
  it('asks for the code of each contact, says where it went, and sends nothing while it is missing', async () => {
    const user = userEvent.setup()

    renderWithProviders(
      <UserSignUpCodeForm
        clientId="__PRODUCT_APP__"
        details={{
          // turystack:if email_required
          email: 'ana@acme.test',
          // turystack:end
          name: 'Ana Ribeiro',
          // turystack:if company
          organization_name: 'Ribeiro Turismo',
          // turystack:end
// turystack:if sign_in_password
          password: 'Lagoa-Azul-Serena-42',
// turystack:end
          // turystack:if phone_required
          phone: '+5511998877665',
          // turystack:end
        }}
        onBack={vi.fn()}
        onSendAgain={vi.fn()}
        onSignedIn={vi.fn()}
        sentCodes={{
          // turystack:if sign_up_email_code
          email: makeCodeDispatch(),
          // turystack:end
          // turystack:if sign_up_phone_code
          phone: makeCodeDispatch(),
          // turystack:end
        }}
        transactionId="tx_1"
      />,
    )

    // turystack:if sign_up_email_code
    expect(
      screen.getByRole('textbox', {
        name: copy.email,
      }),
    ).toBeDefined()
    expect(screen.getByText(/ana@acme\.test/u)).toBeDefined()
    // turystack:end
    // turystack:if sign_up_phone_code
    expect(
      screen.getByRole('textbox', {
        name: copy.phone,
      }),
    ).toBeDefined()
    expect(screen.getByText(/\+5511998877665/u)).toBeDefined()
    // turystack:end

    await user.click(
      screen.getByRole('button', {
        name: copy.submit,
      }),
    )

    expect(attempt).not.toHaveBeenCalled()
  })

  it('sends the codes with what was typed, and follows the answer', async () => {
    const user = userEvent.setup()
    const onSignedIn = vi.fn()

    attempt.mockResolvedValue({
      next_action: {
        type: 'redirect',
        url: CALLBACK,
      },
    })
    renderWithProviders(
      <UserSignUpCodeForm
        clientId="__PRODUCT_APP__"
        details={{
          // turystack:if email_required
          email: 'ana@acme.test',
          // turystack:end
          name: 'Ana Ribeiro',
          // turystack:if company
          organization_name: 'Ribeiro Turismo',
          // turystack:end
// turystack:if sign_in_password
          password: 'Lagoa-Azul-Serena-42',
// turystack:end
          // turystack:if phone_required
          phone: '+5511998877665',
          // turystack:end
        }}
        onBack={vi.fn()}
        onSendAgain={vi.fn()}
        onSignedIn={onSignedIn}
        sentCodes={{
          // turystack:if sign_up_email_code
          email: makeCodeDispatch(),
          // turystack:end
          // turystack:if sign_up_phone_code
          phone: makeCodeDispatch(),
          // turystack:end
        }}
        transactionId="tx_1"
      />,
    )

    // turystack:if sign_up_email_code
    await user.type(
      screen.getByRole('textbox', {
        name: copy.email,
      }),
      '482913',
    )
    // turystack:end
    // turystack:if sign_up_phone_code
    await user.type(
      screen.getByRole('textbox', {
        name: copy.phone,
      }),
      '482913',
    )
    // turystack:end
    await user.click(
      screen.getByRole('button', {
        name: copy.submit,
      }),
    )

    await waitFor(() => {
      expect(onSignedIn).toHaveBeenCalledWith(CALLBACK)
    })
    expect(attempt.mock.lastCall?.[0].body).toMatchObject({
      name: 'Ana Ribeiro',
      transaction_id: 'tx_1',
    })
  })
})
