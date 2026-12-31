// turystack:file-if sign_in_social
import type { SocialProviderSetting } from '@turystack/infra/site-config'

// turystack:if sign_in_redirect
import type { UserSocialIdentityProvider } from '@/~sdk/types/user-social-identity-provider'
// turystack:end
import {
// turystack:if sign_in_apple
  APPLE_SCRIPT_URL,
// turystack:end
// turystack:if sign_in_facebook
  FACEBOOK_AUTHORIZE_URL,
// turystack:end
// turystack:if sign_in_google
  GOOGLE_AUTHORIZE_URL,
// turystack:end
// turystack:if sign_in_microsoft
  MICROSOFT_AUTHORIZE_URL,
// turystack:end
  SOCIAL_CALLBACK_PATH,
// turystack:if sign_in_redirect
  SOCIAL_REQUEST_KEY_PREFIX,
// turystack:end
} from '@/support/social-credential/social-credential.constants'

// turystack:if sign_in_apple
/**
 * Why a provider gave no credential: the browser blocked its window, the
 * person declined, or the provider answered something else.
 */
export type SocialCredentialFailure = 'blocked' | 'cancelled' | 'failed'

export class SocialCredentialError extends Error {
  readonly reason: SocialCredentialFailure

  constructor(reason: SocialCredentialFailure) {
    super(`The social sign-in was ${reason}.`)
    this.name = 'SocialCredentialError'
    this.reason = reason
  }
}

// turystack:end
// turystack:if sign_in_redirect
/** The sign-in a provider's answer belongs to: who asked for it, and its transaction. */
export type PendingSignIn = {
  clientId: string
  invitationToken?: string // the invitation it accepts, instead of only signing in
// turystack:if company && open_sign_up
  signUp?: boolean // it left from the sign-up: an account with no organization founds one
// turystack:end
  transactionId: string
}

/** A provider that answers on a page of this app. */
export type RedirectProvider = 
// turystack:if sign_in_apple
Exclude<
  UserSocialIdentityProvider,
  'apple'
>
// turystack:else
UserSocialIdentityProvider
// turystack:end

export type RedirectProviderSetting = SocialProviderSetting & {
  provider: RedirectProvider
}

/** What the landing page reads from a provider's answer. */
export type SocialRedirectAnswer =
  | {
      credential: string
      outcome: 'credential'
      provider: RedirectProvider
      signIn: PendingSignIn
    }
  | {
      outcome: 'cancelled'
      signIn: PendingSignIn
    }
  | {
      outcome: 'failed'
      signIn: PendingSignIn | undefined
    }

type SocialRequest = {
  provider: RedirectProvider
  signIn: PendingSignIn
}

// turystack:end
// turystack:if sign_in_apple
type AppleSignInAnswer = {
  authorization: {
    id_token?: string
    state?: string
  }
}

type AppleId = {
  auth: {
    init(options: {
      clientId: string
      nonce: string
      redirectURI: string
      scope: string
      state: string
      usePopup: boolean
    }): void
    signIn(): Promise<AppleSignInAnswer>
  }
}

declare global {
  interface Window {
    AppleID?: AppleId
  }
}

// turystack:end
const CANCELLED_ERRORS = new Set([
  'access_denied',
  'popup_closed_by_user',
  'user_cancelled_authorize',
  'user_cancelled_login',
])

/** Where every provider sends its answer: the sign-in app's landing page. */
export function socialRedirectUri(origin = window.location.origin): string {
  return `${origin}${SOCIAL_CALLBACK_PATH}`
}

// turystack:if sign_in_redirect
/**
 * The provider's authorization address for the credential the API verifies,
 * answered in the fragment.
 */
export function socialAuthorizationUrl(
  setting: RedirectProviderSetting,
  request: {
    nonce: string
    redirectUri: string
    state: string
  },
): string {
  const common = {
    client_id: setting.clientId,
    redirect_uri: request.redirectUri,
    state: request.state,
  }

  switch (setting.provider) {
// turystack:if sign_in_google
    case 'google':
      return `${GOOGLE_AUTHORIZE_URL}?${new URLSearchParams({
        ...common,
        nonce: request.nonce,
        prompt: 'select_account',
        response_type: 'id_token',
        scope: 'openid email profile',
      })}`
// turystack:end
// turystack:if sign_in_microsoft
    case 'microsoft':
      return `${MICROSOFT_AUTHORIZE_URL}/${encodeURIComponent(setting.tenantId ?? 'common')}/oauth2/v2.0/authorize?${new URLSearchParams(
        {
          ...common,
          nonce: request.nonce,
          prompt: 'select_account',
          response_mode: 'fragment',
          response_type: 'id_token',
          scope: 'openid email profile',
        },
      )}`
// turystack:end
// turystack:if sign_in_facebook
    case 'facebook':
      return `${FACEBOOK_AUTHORIZE_URL}?${new URLSearchParams({
        ...common,
        response_type: 'token',
        scope: 'email,public_profile',
      })}`
// turystack:end
  }
}

/**
 * Sends the browser to the provider, keeping the sign-in under a fresh `state` in this tab's session
 * storage: the landing page finds it there, and an answer carrying any other
 * state is no request of this tab.
 */
export function startSocialRedirect(
  setting: RedirectProviderSetting,
  signIn: PendingSignIn,
): void {
  const state = crypto.randomUUID()
  const request: SocialRequest = {
    provider: setting.provider,
    signIn,
  }

  sessionStorage.setItem(
    `${SOCIAL_REQUEST_KEY_PREFIX}${state}`,
    JSON.stringify(request),
  )
  window.location.assign(
    socialAuthorizationUrl(setting, {
      nonce: crypto.randomUUID(),
      redirectUri: socialRedirectUri(),
      state,
    }),
  )
}

/**
 * The provider's answer on the landing page — its query and its fragment —
 * against the request this tab sent.
 * The request is read once: a reload of the page cannot replay it. The
 * fragment leaves the address with it, so the credential is in no history.
 */
export function readSocialRedirect(location: {
  hash: string
  search: string
}): SocialRedirectAnswer {
  const parameters = new URLSearchParams(
    [
      location.search.slice(1),
      location.hash.slice(1),
    ]
      .filter((part) => part !== '')
      .join('&'),
  )

  // The state stays: the router keeps its place in the history there.
  window.history.replaceState(
    window.history.state,
    '',
    `${window.location.pathname}${window.location.search}`,
  )

  const key = `${SOCIAL_REQUEST_KEY_PREFIX}${parameters.get('state') ?? ''}`
  const stored = sessionStorage.getItem(key)

  sessionStorage.removeItem(key)

  if (!stored) {
    return {
      outcome: 'failed',
      signIn: undefined,
    }
  }

  const request = JSON.parse(stored) as SocialRequest
  const error = parameters.get('error')

  if (error) {
    const declined = CANCELLED_ERRORS.has(error)

    return declined
      ? {
          outcome: 'cancelled',
          signIn: request.signIn,
        }
      : {
          outcome: 'failed',
          signIn: request.signIn,
        }
  }

  const credential = parameters.get(
// turystack:if sign_in_facebook && sign_in_google || sign_in_facebook && sign_in_microsoft
    request.provider === 'facebook' ? 'access_token' : 'id_token',
// turystack:else
// turystack:if sign_in_facebook
    'access_token',
// turystack:else
    'id_token',
// turystack:end
// turystack:end
  )

  if (!credential) {
    return {
      outcome: 'failed',
      signIn: request.signIn,
    }
  }

  return {
    credential,
    outcome: 'credential',
    provider: request.provider,
    signIn: request.signIn,
  }
}

// turystack:end
// turystack:if sign_in_apple
let appleScript: Promise<void> | undefined

/** Loads Sign in with Apple JS once; the buttons start it before a click. */
export function loadAppleScript(): Promise<void> {
  if (window.AppleID) {
    return Promise.resolve()
  }

  appleScript ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')

    script.async = true
    script.src = APPLE_SCRIPT_URL
    script.addEventListener('load', () => {
      resolve()
    })
    script.addEventListener('error', () => {
      appleScript = undefined
      reject(new SocialCredentialError('failed'))
    })
    document.head.append(script)
  })

  return appleScript
}

/**
 * Apple's ID token, through Sign in with Apple JS in its own window: Apple
 * answers a web page that asks for the name and the address only by posting
 * a form, which a static site cannot receive, so its script carries the
 * answer back instead. Call it straight from the click — with the script
 * loaded, the window opens before the first await, past any popup blocker.
 */
export async function requestAppleCredential(
  setting: SocialProviderSetting,
): Promise<string> {
  const state = crypto.randomUUID()

  const start = () => {
    const apple = window.AppleID

    if (!apple) {
      throw new SocialCredentialError('failed')
    }

    apple.auth.init({
      clientId: setting.clientId,
      nonce: crypto.randomUUID(),
      redirectURI: socialRedirectUri(),
      scope: 'name email',
      state,
      usePopup: true,
    })

    return apple.auth.signIn()
  }

  try {
    const answer = await (window.AppleID
      ? start()
      : loadAppleScript().then(start))
    const credential = answer.authorization.id_token

    if (answer.authorization.state !== state || !credential) {
      throw new SocialCredentialError('failed')
    }

    return credential
  } catch (error) {
    if (error instanceof SocialCredentialError) {
      throw error
    }

    const code = (
      error as
        | {
            error?: string
          }
        | undefined
    )?.error

    if (code === 'popup_blocked_by_browser') {
      throw new SocialCredentialError('blocked')
    }

    const declined = CANCELLED_ERRORS.has(code ?? '')

    throw new SocialCredentialError(declined ? 'cancelled' : 'failed')
  }
}
// turystack:end
