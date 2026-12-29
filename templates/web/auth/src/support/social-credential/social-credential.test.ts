// turystack:file-if sign_in_social
// turystack:if sign_in_apple
import { beforeEach, describe, expect, it, vi } from 'vitest'
// turystack:else
import { describe, expect, it, vi } from 'vitest'
// turystack:end

import {
// turystack:if sign_in_redirect
  type RedirectProvider,
  readSocialRedirect,
// turystack:end
// turystack:if sign_in_apple
  requestAppleCredential,
// turystack:end
// turystack:if sign_in_redirect
  socialAuthorizationUrl,
// turystack:end
  socialRedirectUri,
// turystack:if sign_in_redirect
  startSocialRedirect,
// turystack:end
} from '@/support/social-credential/social-credential'

// turystack:if sign_in_redirect
const REQUEST = {
  nonce: 'nonce-1',
  redirectUri: 'https://auth.acme.test/social-callback',
  state: 'state-1',
}

function parametersOf(url: string) {
  return Object.fromEntries(new URL(url).searchParams)
}

function sendToProvider(provider: RedirectProvider) {
  const assign = vi.fn()

  vi.spyOn(window, 'location', 'get').mockReturnValue({
    ...window.location,
    assign,
    origin: 'https://auth.acme.test',
  })
  startSocialRedirect(
    {
      clientId: 'client-1',
      provider,
    },
    {
      clientId: '__PRODUCT_APP__',
      transactionId: 'tx_1',
    },
  )

  const url = String(assign.mock.calls[0]?.[0])

  return {
    state: new URL(url).searchParams.get('state') ?? '',
    url,
  }
}

// turystack:end
// turystack:if sign_in_apple
beforeEach(() => {
  delete window.AppleID
})

// turystack:end
it('lands every provider on the sign-in app itself', () => {
  expect(socialRedirectUri('https://auth.acme.test')).toBe(
    'https://auth.acme.test/social-callback',
  )
})

// turystack:if sign_in_redirect
describe('socialAuthorizationUrl', () => {
// turystack:if sign_in_google
  it('asks Google for an ID token', () => {
    const url = socialAuthorizationUrl(
      {
        clientId: 'abc.apps.googleusercontent.com',
        provider: 'google',
      },
      REQUEST,
    )

    expect(url.startsWith('https://accounts.google.com/o/oauth2/v2/auth?')).toBe(
      true,
    )
    expect(parametersOf(url)).toMatchObject({
      client_id: 'abc.apps.googleusercontent.com',
      nonce: 'nonce-1',
      redirect_uri: REQUEST.redirectUri,
      response_type: 'id_token',
      state: 'state-1',
    })
  })

// turystack:end
// turystack:if sign_in_microsoft
  it('asks Microsoft for an ID token, in the tenant the stage names', () => {
    const url = socialAuthorizationUrl(
      {
        clientId: 'b3c1',
        provider: 'microsoft',
        tenantId: 'organizations',
      },
      REQUEST,
    )

    expect(
      url.startsWith(
        'https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize?',
      ),
    ).toBe(true)
    expect(parametersOf(url)).toMatchObject({
      client_id: 'b3c1',
      response_mode: 'fragment',
      response_type: 'id_token',
    })
  })

  it('sends Microsoft to the common tenant when the stage names none', () => {
    expect(
      socialAuthorizationUrl(
        {
          clientId: 'b3c1',
          provider: 'microsoft',
        },
        REQUEST,
      ),
    ).toContain('https://login.microsoftonline.com/common/')
  })

// turystack:end
// turystack:if sign_in_facebook
  it("asks Facebook for a user's access token", () => {
    const url = socialAuthorizationUrl(
      {
        clientId: '1234',
        provider: 'facebook',
      },
      REQUEST,
    )

    expect(parametersOf(url)).toMatchObject({
      client_id: '1234',
      response_type: 'token',
      state: 'state-1',
    })
  })

// turystack:end
})

describe('the redirect to a provider and back', () => {
  it('sends the browser to the provider and reads its credential back with the transaction it left from', () => {
    const { state, url } = sendToProvider('__REDIRECT_PROVIDER__')

    expect(parametersOf(url).redirect_uri).toBe(
      'https://auth.acme.test/social-callback',
    )
    expect(
      readSocialRedirect({
        hash: `#__PROVIDER_CREDENTIAL__=jwt&state=${state}`,
        search: '',
      }),
    ).toEqual({
      credential: 'jwt',
      outcome: 'credential',
      provider: '__REDIRECT_PROVIDER__',
      signIn: {
        clientId: '__PRODUCT_APP__',
        transactionId: 'tx_1',
      },
    })
  })

// turystack:if sign_in_facebook
  it("reads Facebook's access token", () => {
    const { state } = sendToProvider('facebook')

    expect(
      readSocialRedirect({
        hash: `#access_token=user-token&state=${state}`,
        search: '',
      }),
    ).toMatchObject({
      credential: 'user-token',
      provider: 'facebook',
    })
  })

// turystack:end
  it('reads an answer once: the same address again is no request of this tab', () => {
    const { state } = sendToProvider('__REDIRECT_PROVIDER__')
    const location = {
      hash: `#__PROVIDER_CREDENTIAL__=jwt&state=${state}`,
      search: '',
    }

    readSocialRedirect(location)

    expect(readSocialRedirect(location)).toEqual({
      outcome: 'failed',
      signIn: undefined,
    })
  })

  it('takes the credential out of the address, keeping the place in the history', () => {
    window.history.replaceState(
      {
        key: 'entry-1',
      },
      '',
      '/social-callback#__PROVIDER_CREDENTIAL__=jwt&state=state-1',
    )

    readSocialRedirect(window.location)

    expect(window.location.hash).toBe('')
    expect(window.location.pathname).toBe('/social-callback')
    expect(window.history.state).toEqual({
      key: 'entry-1',
    })
  })

  it('refuses an answer to a state this tab never sent', () => {
    sendToProvider('__REDIRECT_PROVIDER__')

    expect(
      readSocialRedirect({
        hash: '#__PROVIDER_CREDENTIAL__=jwt&state=forged',
        search: '',
      }),
    ).toEqual({
      outcome: 'failed',
      signIn: undefined,
    })
  })

  it('says the person declined, in the query or the fragment, and keeps the transaction to return to', () => {
    const { state } = sendToProvider('__REDIRECT_PROVIDER__')

    expect(
      readSocialRedirect({
        hash: '#_=_',
        search: `?error=access_denied&error_reason=user_denied&state=${state}`,
      }),
    ).toEqual({
      outcome: 'cancelled',
      signIn: {
        clientId: '__PRODUCT_APP__',
        transactionId: 'tx_1',
      },
    })
  })

  it('says the provider failed when its answer holds no credential', () => {
    const { state } = sendToProvider('__REDIRECT_PROVIDER__')

    expect(
      readSocialRedirect({
        hash: `#state=${state}`,
        search: '',
      }),
    ).toEqual({
      outcome: 'failed',
      signIn: {
        clientId: '__PRODUCT_APP__',
        transactionId: 'tx_1',
      },
    })
  })
})

// turystack:end
// turystack:if sign_in_apple
describe('requestAppleCredential', () => {
  const apple = {
    clientId: 'com.acme.web',
    provider: 'apple' as const,
  }

  it('signs in through Sign in with Apple JS, checking the state it gave it', async () => {
    let state = ''
    const init = vi.fn((options: { state: string }) => {
      state = options.state
    })

    window.AppleID = {
      auth: {
        init,
        signIn: vi.fn(async () => ({
          authorization: {
            id_token: 'apple-jwt',
            state,
          },
        })),
      },
    }

    await expect(requestAppleCredential(apple)).resolves.toBe('apple-jwt')
    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({
        clientId: 'com.acme.web',
        redirectURI: socialRedirectUri(),
        usePopup: true,
      }),
    )
  })

  it.each([
    [
      'popup_closed_by_user',
      'cancelled',
    ],
    [
      'popup_blocked_by_browser',
      'blocked',
    ],
    [
      'invalid_client',
      'failed',
    ],
  ] as const)('reads Apple’s %s as %s', async (error, reason) => {
    window.AppleID = {
      auth: {
        init: vi.fn(),
        signIn: vi.fn(async () => {
          throw {
            error,
          }
        }),
      },
    }

    await expect(requestAppleCredential(apple)).rejects.toMatchObject({
      reason,
    })
  })

  it('refuses an answer carrying another state', async () => {
    window.AppleID = {
      auth: {
        init: vi.fn(),
        signIn: vi.fn(async () => ({
          authorization: {
            id_token: 'apple-jwt',
            state: 'another',
          },
        })),
      },
    }

    await expect(requestAppleCredential(apple)).rejects.toMatchObject({
      reason: 'failed',
    })
  })
})
// turystack:end
