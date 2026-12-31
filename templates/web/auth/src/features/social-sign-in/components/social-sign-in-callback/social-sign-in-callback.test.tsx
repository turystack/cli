// turystack:file-if sign_in_social && sign_in_redirect
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
// turystack:if sign_up_phone_code
import { beforeEach, describe, expect, it, vi } from 'vitest'
// turystack:else
import { describe, expect, it, vi } from 'vitest'
// turystack:end
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { answerWith } from '__SCOPE__/web-ui/testing'
// turystack:if sign_up_phone_code
import { sendCode } from '@/~sdk/session/send-code'
// turystack:end
// turystack:if !open_sign_up && phone_required
import { acceptInvitation } from '@/~sdk/invitation/accept-invitation'
// turystack:end
import { signInWithProvider } from '@/~sdk/session/sign-in-with-provider'
import { SocialSignInCallback } from '@/features/social-sign-in/components/social-sign-in-callback/social-sign-in-callback'
import messages from '@/i18n/__BASE_LOCALE__/index'
// turystack:if sign_up_phone_code
import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch'
// turystack:end

const provide = vi.fn()
// turystack:if sign_up_phone_code
const requestCode = vi.fn()
// turystack:end
const readSocialRedirect = vi.hoisted(() => vi.fn())

// turystack:if sign_up_phone_code
answerWith(sendCode, requestCode)

// turystack:end
answerWith(signInWithProvider, provide)
// turystack:if !open_sign_up && phone_required
answerWith(acceptInvitation, provide)
// turystack:end

vi.mock(
  '@/support/social-credential/social-credential',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/support/social-credential/social-credential')
    >()),
    readSocialRedirect,
  }),
)

const copy = messages.iam.social
// turystack:if sign_up_phone_code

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
  requestCode.mockImplementation(() => Promise.resolve(makeCodeDispatch()))
})
// turystack:end

function mount() {
  const onReturn = vi.fn()
  const onSignedIn = vi.fn()
  const view = renderWithProviders(
    <SocialSignInCallback onReturn={onReturn} onSignedIn={onSignedIn} />,
  )

  return {
    container: view.container,
    onReturn,
    onSignedIn,
  }
}

describe('SocialSignInCallback', () => {
  it("signs in with the provider's credential inside the transaction it left from, and hands the redirect up", async () => {
    readSocialRedirect.mockReturnValue({
      credential: 'id-token',
      outcome: 'credential',
      provider: '__REDIRECT_PROVIDER__',
      signIn: {
        clientId: '__PRODUCT_APP__',
        transactionId: 'tx_1',
      },
    })
    provide.mockResolvedValue({
      next_action: {
        type: 'redirect',
        url: 'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      },
    })

    const { onSignedIn } = mount()

    await vi.waitFor(() => {
      expect(onSignedIn).toHaveBeenCalledWith(
        'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      )
    })
    expect(provide).toHaveBeenCalledTimes(1)
    expect(provide.mock.calls[0]?.[0].body).toMatchObject({
      id_token: 'id-token',
      provider: '__REDIRECT_PROVIDER__',
      transaction_id: 'tx_1',
    })
  })

  // turystack:if phone_required
  it('asks the phone a new account needs, and signs in with the same credential', async () => {
    const user = userEvent.setup()

    readSocialRedirect.mockReturnValue({
      credential: 'id-token',
      outcome: 'credential',
      provider: '__REDIRECT_PROVIDER__',
      signIn: {
        clientId: '__PRODUCT_APP__',
        // turystack:if !open_sign_up
        invitationToken: 'k3Jf9xQ2',
        // turystack:end
        transactionId: 'tx_1',
      },
    })
    provide
      .mockRejectedValueOnce(
        apiFailure(400, 'iam.phone_required', 'Phone required'),
      )
      .mockResolvedValueOnce({
        next_action: {
          type: 'redirect',
          url: 'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
        },
      })

    const { onSignedIn } = mount()

    await user.type(
      await screen.findByRole('textbox', {
        name: messages.iam.phone.label,
      }),
      '+5511998877665',
    )
    await user.click(
      screen.getByRole('button', {
        name: messages.iam.phone.submit,
      }),
    )
    // turystack:if sign_up_phone_code
    await user.type(
      await screen.findByRole('textbox', {
        name: messages.iam.signUp.code.phone,
      }),
      '482913',
    )
    await user.click(
      screen.getByRole('button', {
        name: messages.iam.signUp.code.submit,
      }),
    )
    // turystack:end

    await vi.waitFor(() => {
      expect(onSignedIn).toHaveBeenCalledWith(
        'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      )
    })
    expect(provide.mock.lastCall?.[0].body).toMatchObject({
      id_token: 'id-token',
      phone: '+5511998877665',
      // turystack:if sign_up_phone_code
      phone_code: '482913',
      // turystack:end
    })
  })

  // turystack:end
  it('goes straight back to the sign-in when the person declined at the provider', () => {
    readSocialRedirect.mockReturnValue({
      outcome: 'cancelled',
      signIn: {
        clientId: '__PRODUCT_APP__',
        transactionId: 'tx_1',
      },
    })

    const { onReturn } = mount()

    expect(onReturn).toHaveBeenCalledWith({
      clientId: '__PRODUCT_APP__',
      transactionId: 'tx_1',
    })
    expect(provide).not.toHaveBeenCalled()
  })

  it('says the provider did not confirm the account, with the way back @axe-clean', async () => {
    const user = userEvent.setup()

    readSocialRedirect.mockReturnValue({
      outcome: 'failed',
      signIn: undefined,
    })

    const { container, onReturn } = mount()

    expect(await screen.findByText(copy.failed)).toBeDefined()
    expect(await axe(container)).toHaveNoViolations()

    await user.click(
      screen.getByRole('button', {
        name: copy.back,
      }),
    )

    expect(onReturn).toHaveBeenCalledWith(undefined)
    expect(provide).not.toHaveBeenCalled()
  })

  it("shows the API's refusal in its own words, with the way back to the same transaction", async () => {
    const user = userEvent.setup()

    readSocialRedirect.mockReturnValue({
      credential: 'forged',
      outcome: 'credential',
      provider: '__REDIRECT_PROVIDER__',
      signIn: {
        clientId: '__PRODUCT_APP__',
        transactionId: 'tx_1',
      },
    })
    provide.mockRejectedValue(
      apiFailure(
        401,
        'social_auth.unauthorized',
        'Social authentication failed.',
      ),
    )

    const { onReturn, onSignedIn } = mount()

    expect(await screen.findByRole('alert')).toBeDefined()
    await user.click(
      screen.getByRole('button', {
        name: copy.back,
      }),
    )
    expect(onReturn).toHaveBeenCalledWith({
      clientId: '__PRODUCT_APP__',
      transactionId: 'tx_1',
    })
    expect(onSignedIn).not.toHaveBeenCalled()
  })
// turystack:if company && open_sign_up

  it('offers an account to who has none of this app, and opens it with the same credential', async () => {
    const user = userEvent.setup()

    readSocialRedirect.mockReturnValue({
      credential: 'id-token',
      outcome: 'credential',
      provider: '__REDIRECT_PROVIDER__',
      signIn: {
        clientId: '__PRODUCT_APP__',
        transactionId: 'tx_1',
      },
    })
    provide
      .mockRejectedValueOnce(apiFailure(403, 'access.forbidden', 'Forbidden'))
      .mockResolvedValueOnce({
        account_existed: true,
        next_action: {
          type: 'redirect',
          url: 'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
        },
      })

    const { onSignedIn } = mount()

    expect(await screen.findByText(messages.iam.signIn.noAccess)).toBeDefined()
    await user.click(
      screen.getByRole('button', {
        name: messages.app.actions.createAccount,
      }),
    )

    expect(
      await screen.findByText(messages.app.accountExisted.title),
    ).toBeDefined()
    expect(provide.mock.lastCall?.[0].body).toMatchObject({
      id_token: 'id-token',
      sign_up: true,
      transaction_id: 'tx_1',
    })
    expect(onSignedIn).not.toHaveBeenCalled()

    await user.click(
      screen.getByRole('button', {
        name: messages.app.accountExisted.continue,
      }),
    )
    expect(onSignedIn).toHaveBeenCalledWith(
      'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
    )
  })
// turystack:end
})
