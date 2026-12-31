// turystack:file-if sign_in_social
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
// turystack:if sign_in_apple
import { axe } from 'vitest-axe'
// turystack:end

import type { SocialProviderSetting } from '@turystack/infra/site-config'
// turystack:if sign_in_apple
import { apiFailure, renderWithProviders } from '@turystack/react-testing'
// turystack:else
import { renderWithProviders } from '@turystack/react-testing'
// turystack:end

// turystack:if sign_in_apple
import { SocialCredentialError } from '@/support/social-credential/social-credential'
// turystack:end

import { answerWith } from '__SCOPE__/web-ui/testing'
// turystack:if sign_in_apple && sign_up_phone_code
import { sendCode } from '@/~sdk/session/send-code'
// turystack:end
// turystack:if !open_sign_up && sign_in_apple && phone_required
import { acceptInvitation } from '@/~sdk/invitation/accept-invitation'
// turystack:end
import { signInWithProvider } from '@/~sdk/session/sign-in-with-provider'
import { SocialSignInButtons } from '@/features/social-sign-in/components/social-sign-in-buttons/social-sign-in-buttons'
import messages from '@/i18n/__BASE_LOCALE__/index'
// turystack:if sign_in_apple && sign_up_phone_code
import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch'
// turystack:end

const provide = vi.fn()
// turystack:if sign_in_apple && sign_up_phone_code
const requestCode = vi.fn()
// turystack:end
// turystack:if sign_in_apple
const requestAppleCredential = vi.hoisted(() => vi.fn())
// turystack:end
// turystack:if sign_in_redirect
const startSocialRedirect = vi.hoisted(() => vi.fn())
// turystack:end
const configured = vi.hoisted(() => ({
  providers: [] as SocialProviderSetting[],
}))

// turystack:if sign_in_apple && sign_up_phone_code
answerWith(sendCode, requestCode)

// turystack:end
answerWith(signInWithProvider, provide)
// turystack:if !open_sign_up && sign_in_apple && phone_required
answerWith(acceptInvitation, provide)
// turystack:end

vi.mock(
  '@/support/social-credential/social-credential',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/support/social-credential/social-credential')
    >()),
// turystack:if sign_in_apple
    loadAppleScript: () => Promise.resolve(),
    requestAppleCredential,
// turystack:end
// turystack:if sign_in_redirect
    startSocialRedirect,
// turystack:end
  }),
)

vi.mock('__SCOPE__/web-ui/client', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('__SCOPE__/web-ui/client')>()

  return {
    ...original,
    siteConfig: () => ({
      ...original.siteConfig(),
      socialProviders: configured.providers,
    }),
  }
})

const copy = messages.iam.social
// turystack:if sign_in_apple && sign_up_phone_code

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

// turystack:if sign_in_apple
function mount(invitationToken?: string) {
  const onSignedIn = vi.fn()
  const view = renderWithProviders(
    <SocialSignInButtons
      clientId="__PRODUCT_APP__"
      invitationToken={invitationToken}
      onSignedIn={onSignedIn}
      transactionId="tx_1"
    />,
  )

  return {
    container: view.container,
    onSignedIn,
  }
}

// turystack:else
function mount(invitationToken?: string) {
  const view = renderWithProviders(
    <SocialSignInButtons
      clientId="__PRODUCT_APP__"
      invitationToken={invitationToken}
      transactionId="tx_1"
    />,
  )

  return {
    container: view.container,
  }
}

// turystack:end
beforeEach(() => {
  configured.providers = [
// turystack:if sign_in_google
    {
      clientId: 'abc.apps.googleusercontent.com',
      provider: 'google',
    },
// turystack:end
// turystack:if sign_in_apple
    {
      clientId: 'com.acme.web',
      provider: 'apple',
    },
// turystack:end
// turystack:if sign_in_microsoft
    {
      clientId: 'b3c1',
      provider: 'microsoft',
    },
// turystack:end
// turystack:if sign_in_facebook
    {
      clientId: '1234',
      provider: 'facebook',
    },
// turystack:end
  ]
})

// turystack:if sign_in_password || sign_in_code
/** The line is drawn for the eye alone, so assistive technology never meets it. */
function separator() {
  return screen.queryByRole('separator', {
    hidden: true,
  })
}

// turystack:end
describe('the social sign-in buttons', () => {
// turystack:if sign_in_password || sign_in_code
  it('parts the buttons from the form below them', () => {
    mount()

    expect(separator()).not.toBeNull()
  })

// turystack:if !sign_in_password && !account_form
  it('ends an invitation at the buttons, with no line after them', () => {
    mount('k3Jf9xQ2')

    expect(separator()).toBeNull()
  })

// turystack:end
// turystack:end
  it("shows one button per provider the stage's /config.json turns on, in its order", () => {
    mount()

    expect(
      screen.getAllByRole('button').map((button) => button.textContent),
    ).toEqual([
// turystack:if sign_in_google
      copy.google,
// turystack:end
// turystack:if sign_in_apple
      copy.apple,
// turystack:end
// turystack:if sign_in_microsoft
      copy.microsoft,
// turystack:end
// turystack:if sign_in_facebook
      copy.facebook,
// turystack:end
    ])
  })

  it('leaves out a provider the API does not verify', () => {
    configured.providers = [
      {
        clientId: 'client-1',
        provider: 'another' as SocialProviderSetting['provider'],
      },
    ]
    mount()

    expect(screen.queryByRole('button')).toBeNull()
  })

// turystack:if sign_in_password || sign_in_code
  it('shows nothing when the stage turns no provider on', () => {
    configured.providers = []

    const { container } = mount()

    expect(screen.queryByRole('button')).toBeNull()
    expect(container.textContent).toBe('')
  })

// turystack:else
  it('says so when the stage turns no provider on: there is no other way in', () => {
    configured.providers = []
    mount()

    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByText(copy.none)).toBeDefined()
  })

// turystack:end
// turystack:if sign_in_redirect
  it('sends the browser to the provider with the transaction and the invitation, asking the API nothing yet', async () => {
    const user = userEvent.setup()
    const setting = configured.providers.find(
      ({ provider }) => provider === '__REDIRECT_PROVIDER__',
    )

    mount('k3Jf9xQ2')

    await user.click(
      screen.getByRole('button', {
        name: copy.__REDIRECT_PROVIDER__,
      }),
    )

    expect(startSocialRedirect).toHaveBeenCalledWith(setting, {
      clientId: '__PRODUCT_APP__',
      invitationToken: 'k3Jf9xQ2',
// turystack:if company && open_sign_up
      signUp: false,
// turystack:end
      transactionId: 'tx_1',
    })
    expect(provide).not.toHaveBeenCalled()
  })

// turystack:end
// turystack:if sign_in_apple
  it("signs in with Apple's ID token inside the transaction and hands the redirect up", async () => {
    const user = userEvent.setup()

    requestAppleCredential.mockResolvedValue('apple-id-token')
    provide.mockResolvedValue({
      next_action: {
        type: 'redirect',
        url: 'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      },
    })

    const { onSignedIn } = mount()

    await user.click(
      screen.getByRole('button', {
        name: copy.apple,
      }),
    )

    expect(requestAppleCredential).toHaveBeenCalledWith({
      clientId: 'com.acme.web',
      provider: 'apple',
    })
    await vi.waitFor(() => {
      expect(onSignedIn).toHaveBeenCalledWith(
        'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc',
      )
    })
    expect(provide.mock.calls[0]?.[0].body).toMatchObject({
      id_token: 'apple-id-token',
      provider: 'apple',
      transaction_id: 'tx_1',
    })
  })

  // turystack:if phone_required
  it('asks the phone a new account needs, and signs in with the same credential', async () => {
    const user = userEvent.setup()

    requestAppleCredential.mockResolvedValue('apple-id-token')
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

    // turystack:if open_sign_up
    const { onSignedIn } = mount()
    // turystack:else
    const { onSignedIn } = mount('k3Jf9xQ2')
    // turystack:end

    await user.click(
      screen.getByRole('button', {
        name: copy.apple,
      }),
    )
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
    // turystack:if sign_in_apple && sign_up_phone_code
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
      id_token: 'apple-id-token',
      phone: '+5511998877665',
      // turystack:if sign_in_apple && sign_up_phone_code
      phone_code: '482913',
      // turystack:end
    })
  })

  // turystack:end
  it('stays quiet when the person closes Apple’s window, and asks for no sign-in', async () => {
    const user = userEvent.setup()

    requestAppleCredential.mockRejectedValue(
      new SocialCredentialError('cancelled'),
    )
    mount()

    await user.click(
      screen.getByRole('button', {
        name: copy.apple,
      }),
    )

    expect(screen.queryByRole('alert')).toBeNull()
    expect(provide).not.toHaveBeenCalled()
  })

  it('says the browser blocked Apple’s window', async () => {
    const user = userEvent.setup()

    requestAppleCredential.mockRejectedValue(
      new SocialCredentialError('blocked'),
    )
    mount()

    await user.click(
      screen.getByRole('button', {
        name: copy.apple,
      }),
    )

    expect(await screen.findByText(copy.blocked)).toBeDefined()
  })

  // turystack:if email_required
  it('says an address the provider did not confirm enters another way', async () => {
    const user = userEvent.setup()

    requestAppleCredential.mockResolvedValue('unverified')
    provide.mockRejectedValue(
      apiFailure(400, 'iam.provider_email_unverified', 'Not verified'),
    )
    mount()

    await user.click(
      screen.getByRole('button', {
        name: copy.apple,
      }),
    )

    expect(
      await screen.findByText(messages.iam.errors.provider_email_unverified),
    ).toBeDefined()
  })

  // turystack:end
  it('shows a refusal of the API in its own words @axe-clean', async () => {
    const user = userEvent.setup()

    requestAppleCredential.mockResolvedValue('forged')
    provide.mockRejectedValue(
      apiFailure(
        401,
        'social_auth.unauthorized',
        'Social authentication failed.',
      ),
    )

    const { container, onSignedIn } = mount()

    await user.click(
      screen.getByRole('button', {
        name: copy.apple,
      }),
    )

    expect(await screen.findByRole('alert')).toBeDefined()
    expect(onSignedIn).not.toHaveBeenCalled()
    expect(await axe(container)).toHaveNoViolations()
  })
// turystack:end
})
