import { renderBiomeConfig } from '../../../workspace/biome.js'
import { originEnvName } from '../../../workspace/env-names.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { SupportedLocale } from '../../../workspace/locales.js'
import type {
  OrganizationKind,
  SignInLayout,
} from '../../../workspace/oauth-clients.js'
import type { Features } from '../questions/features.js'
import { withNativeClients } from './oauth-clients-native.js'
import { generateSignInFiles } from './oauth-clients-sign-in.js'
import { renderManifest, sortedRecord } from './tsconfig.js'

// turystack-proof:pattern-data — this file emits a package as source text.

/**
 * The package's test run: the frontend preset — the React half needs a DOM —
 * a clean slate of mocks and stubs before each case, and the package's own
 * setup, which points the auth client at the API. The coverage scope is
 * \`@turystack/config\`'s, which leaves out \`src/e2e/\` — the sign-in the E2E
 * suites drive a browser with, proved by every app's E2E. The setup it runs
 * is \`vitest.setup.ts\`, at the package's root, where a config file lives.
 */
const VITEST_CONFIG = `import react from '@vitejs/plugin-react'
import { web } from '@turystack/frontend-config/vitest'

export default web({
  include: [
    'src/**/*.test.ts',
    'src/**/*.test.tsx',
  ],
  mockReset: true,
  plugins: [
    react(),
  ],
  restoreMocks: true,
  setupFiles: [
    './vitest.setup.ts',
  ],
  unstubEnvs: true,
  unstubGlobals: true,
})
`

/**
 * What every case starts from: no session record, no verifier, and the
 * browser at the root — the three things the runtime reads before it decides.
 */
const TEST_SETUP = `import { beforeEach } from 'vitest'

import { configureAuthClient } from '@/react/session/auth.client.js'

// What an app's main.tsx reads from the stage's /config.json.
configureAuthClient({
  apiBaseUrl: 'http://localhost:3000',
})

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  window.history.replaceState(null, '', '/')
})
`

/**
 * The code the guards of \`@turystack/nestjs-access\` answer a request with when
 * its session is gone: no cookie, an expired one, or one revoked.
 */
const SESSION_ENDED_CODE = 'access.unauthorized'

/** How a write that ends the session tells a refusal of one already over. */
const SESSION_ENDED = `const SESSION_ENDED = '${SESSION_ENDED_CODE}'

/** Whether the API refused because the session is gone, read by its code. */
export function isSessionEnded(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === SESSION_ENDED
  )
}
`

const SESSION_ENDED_TEST = `import { describe, expect, it } from 'vitest'

import { isSessionEnded } from '@/react/session-ended/session-ended.js'

describe('isSessionEnded', () => {
  it('reads the code the guards answer a dead session with', () => {
    expect(
      isSessionEnded({
        code: '${SESSION_ENDED_CODE}',
      }),
    ).toBe(true)
  })

  it.each([
    {
      code: 'access.forbidden',
    },
    {
      code: undefined,
    },
    new Error('network'),
    null,
  ])('reads anything else as a live session (%#)', (error) => {
    expect(isSessionEnded(error)).toBe(false)
  })
})
`

/**
 * The session outside React: the app's API client renews it when a request
 * finds it over, or ends it, and \`AuthProvider\` follows. Both renew by the
 * same call, so one refresh cookie is never spent twice.
 */
const SESSION_CONTROL = `import { refreshSession } from '@/react/session/auth.client.js'
import {
  clearSession,
  type Session,
  writeSession,
} from '@/react/session/session.js'

type Watcher = (session: Session | null) => void

const watchers = new Set<Watcher>()

const renewals = new Map<string, Promise<boolean>>()

/** Tells who shows the session that it was renewed, or that it is over (\`null\`). */
export function watchSession(watcher: Watcher): () => void {
  watchers.add(watcher)

  return () => {
    watchers.delete(watcher)
  }
}

function tell(session: Session | null) {
  for (const watcher of watchers) {
    watcher(session)
  }
}

/** The session is over: it is forgotten here, and \`AuthProvider\` goes to sign-in. */
export function endSession(): void {
  clearSession()
  tell(null)
}

/**
 * Renews the session, and says whether the API accepted. Whoever asks while
 * one is in flight shares its answer: the cookie is renewed once. A failure
 * that is not a refusal rejects, and the session stays.
 */
export function renewSession(client: string): Promise<boolean> {
  const running = renewals.get(client)

  if (running) {
    return running
  }

  const renewal = refreshSession(client)
    .then((session) => {
      if (session) {
        writeSession(session)
        tell(session)
      }

      return session !== null
    })
    .finally(() => {
      renewals.delete(client)
    })

  renewals.set(client, renewal)

  return renewal
}
`

const SESSION_CONTROL_TEST = `import { describe, expect, it, vi } from 'vitest'

import { refreshSession } from '@/react/session/auth.client.js'
import { readSession, writeSession } from '@/react/session/session.js'
import {
  endSession,
  renewSession,
  watchSession,
} from '@/react/session/session-control.js'

vi.mock('@/react/session/auth.client.js')

const SOON = Date.now() + 60_000
const LATER = Date.now() + 3_600_000

describe('renewSession', () => {
  it('renews once for everyone who asks at the same time, and tells the new session', async () => {
    const watcher = vi.fn()
    const stop = watchSession(watcher)

    vi.mocked(refreshSession).mockResolvedValue({
      expires_at: LATER,
    })

    await expect(
      Promise.all([
        renewSession('product'),
        renewSession('product'),
      ]),
    ).resolves.toEqual([
      true,
      true,
    ])
    stop()

    expect(refreshSession).toHaveBeenCalledTimes(1)
    expect(watcher).toHaveBeenCalledExactlyOnceWith({
      expires_at: LATER,
    })
    expect(readSession()).toEqual({
      expires_at: LATER,
    })
  })

  it('says the API refused, and leaves the end of the session to who asked', async () => {
    writeSession({
      expires_at: SOON,
    })
    vi.mocked(refreshSession).mockResolvedValue(null)

    await expect(renewSession('product')).resolves.toBe(false)
    expect(readSession()).toEqual({
      expires_at: SOON,
    })
  })

  it('asks again after a renewal that got no answer', async () => {
    vi.mocked(refreshSession)
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({
        expires_at: LATER,
      })

    await expect(renewSession('product')).rejects.toBeInstanceOf(TypeError)
    await expect(renewSession('product')).resolves.toBe(true)
  })
})

describe('endSession', () => {
  it('forgets the session and tells it is over', () => {
    const watcher = vi.fn()
    const stop = watchSession(watcher)

    writeSession({
      expires_at: LATER,
    })
    endSession()
    stop()

    expect(readSession()).toBeNull()
    expect(watcher).toHaveBeenCalledExactlyOnceWith(null)
  })
})
`

/** The end user's app signs in on its own screens: iOS and Android, before a site of it exists. */
const CUSTOMER_CLIENT = 'customer'

const CUSTOMER_CLIENT_ENTRY = `  ${CUSTOMER_CLIENT}: {
    platform: 'native',
    roleAudience: 'customer',
    scopes: [],
  },`

/** What a client says it acts for: a kind of company, or, with none, whose role the person uses. */
function actsFor(company: boolean): string {
  return company ? 'organizationKind' : 'roleAudience'
}

/** What the generated tests name of the first client: its id and where it comes back. */
type TestClient = {
  callbackPath: string
  name: string
}

/**
 * What decides something with the registry — the redirect URI of a client,
 * an unregistered one left out — proved through `clientRedirectUri` and
 * `oauthClients`; the lookup itself has its own spec (`renderClientsTest`).
 */
function renderClientsTest(
  client: TestClient,
  company: boolean,
  openSignUp: boolean,
): string {
  return `import { describe, expect, it } from 'vitest'

${
  openSignUp
    ? `import { getClient, opensSignUp } from '@/clients.js'
import { CLIENTS } from '@/clients.constants.js'`
    : "import { getClient } from '@/clients.js'"
}

describe('getClient', () => {
  it('answers a registered client with its configuration', () => {
    expect(getClient('${client.name}')?.callbackPath).toBe('${client.callbackPath}')
  })

  it('answers undefined for an id the registry does not hold', () => {
    expect(getClient('unknown')).toBeUndefined()
  })
})
${
  openSignUp
    ? `
describe('opensSignUp', () => {
  it('opens sign-up exactly for the ${company ? 'clients whose organizations a person founds' : 'clients of customers'}', () => {
    for (const [id, config] of Object.entries(CLIENTS)) {
      expect(opensSignUp(id)).toBe(config.${actsFor(company)} === 'customer')
    }
  })

  it('keeps sign-up closed for an id the registry does not hold', () => {
    expect(opensSignUp('unknown')).toBe(false)
  })
})
`
    : ''
}`
}

function renderOAuthClientsTest(client: TestClient): string {
  return `import { describe, expect, it } from 'vitest'

import { clientRedirectUri, oauthClients } from '@/oauth-clients.js'

describe('clientRedirectUri', () => {
  it('puts the callback path under the origin the caller configured', () => {
    expect(clientRedirectUri('${client.name}', 'https://app.acme.test')).toBe(
      'https://app.acme.test${client.callbackPath}',
    )
  })

  it('answers null for an unregistered client, so boot leaves it out', () => {
    expect(clientRedirectUri('unknown', 'https://app.acme.test')).toBeNull()
  })
})

describe('oauthClients', () => {
  it('registers a client with an origin, in the shape the API expects', () => {
    expect(
      oauthClients({
        ${quoteKey(client.name)}: 'https://app.acme.test',
      }),
    ).toContainEqual({
      id: '${client.name}',
      redirectUris: [
        'https://app.acme.test${client.callbackPath}',
      ],
      scopes: [],
    })
  })

  it('leaves out a site with no origin configured', () => {
    expect(
      oauthClients({}).map(({ id }) => id),
    ).not.toContain('${client.name}')
  })
})
`
}

function quoteKey(name: string): string {
  const isIdentifier = /^[A-Za-z_$][\w$]*$/u.test(name)

  return isIdentifier ? name : `'${name}'`
}

const PKCE_TEST = `import { describe, expect, it } from 'vitest'

import { createVerifier, deriveChallenge } from '@/react/session/pkce.js'

describe('PKCE', () => {
  it('creates a fresh URL-safe verifier of 43 characters each time', () => {
    const verifier = createVerifier()

    expect(verifier).toMatch(/^[\\w-]{43}$/u)
    expect(createVerifier()).not.toBe(verifier)
  })

  it('derives the S256 challenge RFC 7636 gives for its example verifier', async () => {
    expect(
      await deriveChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),
    ).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
  })
})
`

const SESSION_TEST = `import { describe, expect, it, vi } from 'vitest'

import {
  clearSession,
  clearVerifier,
  readSession,
  readVerifier,
  rememberVerifier,
  writeSession,
} from '@/react/session/session.js'

function refuseStorage() {
  const refuse = () => {
    throw new DOMException('Storage is disabled', 'SecurityError')
  }

  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(refuse)
}

describe('the session record', () => {
  it('keeps when the session expires, and forgets it when cleared', () => {
    const expiresAt = Date.now() + 60_000

    writeSession({
      expires_at: expiresAt,
    })

    expect(readSession()).toEqual({
      expires_at: expiresAt,
    })

    clearSession()

    expect(readSession()).toBeNull()
  })

  it('reads an expired or unreadable record as no session', () => {
    writeSession({
      expires_at: Date.now() - 1,
    })

    expect(readSession()).toBeNull()

    localStorage.setItem('session.expires', 'soon')

    expect(readSession()).toBeNull()
  })

  it('reads no session, and stores nothing, when the browser refuses storage', () => {
    refuseStorage()

    expect(() =>
      writeSession({
        expires_at: Date.now() + 60_000,
      }),
    ).not.toThrow()
    expect(readSession()).toBeNull()
    expect(() => clearSession()).not.toThrow()
  })
})

describe('the verifier of a sign-in in flight', () => {
  it('keeps the verifier and where to come back to, until cleared', () => {
    rememberVerifier('verifier_1', '/orders?page=2')

    expect(readVerifier()).toEqual({
      returnTo: '/orders?page=2',
      verifier: 'verifier_1',
    })

    clearVerifier()

    expect(readVerifier()).toEqual({
      returnTo: '/',
      verifier: null,
    })
  })

  it.each([
    'https://evil.test/orders',
    '//evil.test',
    'javascript:alert(1)',
    'http://[',
  ])('comes back to the root when the address kept is not of this app: %s', (address) => {
    rememberVerifier('verifier_1', address)

    expect(readVerifier()).toEqual({
      returnTo: '/',
      verifier: 'verifier_1',
    })
  })

  it('reads no verifier, and comes back to the root, when the browser refuses storage', () => {
    refuseStorage()

    expect(() => rememberVerifier('verifier_1', '/orders')).not.toThrow()
    expect(readVerifier()).toEqual({
      returnTo: '/',
      verifier: null,
    })
    expect(() => clearVerifier()).not.toThrow()
  })
})
`

/**
 * The seam between the browser and the authorization server, at the
 * integration level: the network is replaced, everything above it is real.
 */
function renderAuthClientTest(client: TestClient): string {
  return `import { describe, expect, it, vi } from 'vitest'

import {
  AuthError,
  beginSignIn,
  completeSignIn,
  refreshSession,
} from '@/react/session/auth.client.js'
import { TIMEOUT_MILLISECONDS } from '@/react/session/auth.client.constants.js'
import { readVerifier, rememberVerifier } from '@/react/session/session.js'

const CLIENT = '${client.name}'

function answer(status: number, body?: unknown) {
  const text =
    typeof body === 'string' || body === undefined
      ? (body ?? null)
      : JSON.stringify(body)

  return vi.fn().mockResolvedValue(
    new Response(text, {
      headers: {
        'content-type':
          typeof body === 'string' ? 'text/plain' : 'application/json',
      },
      status,
    }),
  )
}

function call(fetchMock: ReturnType<typeof vi.fn>) {
  return fetchMock.mock.calls[0] as [
    string,
    RequestInit,
  ]
}

describe('beginSignIn', () => {
  it('sends the browser to authorize with a S256 challenge, remembering where it was', async () => {
    const assign = vi.fn()
    vi.stubGlobal('location', {
      ...window.location,
      assign,
      origin: 'http://localhost:3000',
      pathname: '/orders',
      search: '?page=2',
    })

    await beginSignIn(CLIENT)

    const target = new URL(String(assign.mock.calls[0]?.[0]))

    expect(target.origin + target.pathname).toBe(
      'http://localhost:3000/api/v1/auth/authorize',
    )
    expect(target.searchParams.get('client_id')).toBe(CLIENT)
    expect(target.searchParams.get('code_challenge_method')).toBe('S256')
    expect(target.searchParams.get('code_challenge')).toMatch(/^[\\w-]{43}$/u)
    expect(target.searchParams.get('redirect_uri')).toBe(
      'http://localhost:3000${client.callbackPath}',
    )
    expect(target.searchParams.has('scope')).toBe(false)
    expect(readVerifier().returnTo).toBe('/orders?page=2')
  })

  it('carries a login hint to the server, and never back to this page', async () => {
    const assign = vi.fn()
    vi.stubGlobal('location', {
      ...window.location,
      assign,
      origin: 'http://localhost:3000',
      pathname: '/',
      search: '?login_hint=invitation%3Aa-token&page=2',
    })

    await beginSignIn(CLIENT, {
      loginHint: 'invitation:a-token',
    })

    const target = new URL(String(assign.mock.calls[0]?.[0]))

    expect(target.searchParams.get('login_hint')).toBe('invitation:a-token')
    expect(readVerifier().returnTo).toBe('/?page=2')
  })

  it('comes back to the start, never to the callback a hinted sign-in began on', async () => {
    vi.stubGlobal('location', {
      ...window.location,
      assign: vi.fn(),
      origin: 'http://localhost:3000',
      pathname: '${client.callbackPath}',
      search: '?login_hint=invitation%3Aa-token',
    })

    await beginSignIn(CLIENT, {
      loginHint: 'invitation:a-token',
    })

    expect(readVerifier().returnTo).toBe('/')
  })

  it('refuses a client the registry does not know', async () => {
    await expect(beginSignIn('unknown')).rejects.toThrow(Error)
  })
})

describe('a refusal that says how long to wait', () => {
  function refused(retryAfter: string) {
    return vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 'rate_limit.exceeded',
          message: 'Too many requests',
          status_code: 429,
        }),
        {
          headers: {
            'retry-after': retryAfter,
          },
          status: 429,
        },
      ),
    )
  }

  it('keeps a wait given in seconds, for the retry policy to read', async () => {
    vi.stubGlobal('fetch', refused('2'))

    await expect(refreshSession(CLIENT)).rejects.toMatchObject({
      retryAfterMilliseconds: 2000,
      statusCode: 429,
    })
  })

  it('keeps a wait given as an HTTP date', async () => {
    vi.stubGlobal(
      'fetch',
      refused(new Date(Date.now() + 60_000).toUTCString()),
    )

    const error = (await refreshSession(CLIENT).catch(
      (refusal: unknown) => refusal,
    )) as AuthError

    expect(error.retryAfterMilliseconds).toBeGreaterThan(50_000)
    expect(error.retryAfterMilliseconds).toBeLessThanOrEqual(60_000)
  })

  it('has no wait when the API named none', async () => {
    vi.stubGlobal(
      'fetch',
      answer(429, {
        code: 'rate_limit.exceeded',
        message: 'Too many requests',
        status_code: 429,
      }),
    )

    await expect(refreshSession(CLIENT)).rejects.toMatchObject({
      retryAfterMilliseconds: undefined,
    })
  })
})

describe('completeSignIn', () => {
  it('exchanges the code with the verifier this browser kept, and answers with the session', async () => {
    rememberVerifier('verifier_1', '/orders?page=2')
    const fetchMock = answer(200, {
      expires_at: 1_700_000_000_000,
    })
    vi.stubGlobal('fetch', fetchMock)

    expect(await completeSignIn(CLIENT, 'code_1')).toEqual({
      returnTo: '/orders?page=2',
      session: {
        expires_at: 1_700_000_000_000,
      },
    })

    const [url, init] = call(fetchMock)

    expect(url).toBe('http://localhost:3000/api/v1/auth/token')
    expect(init.method).toBe('POST')
    expect(init.credentials).toBe('include')
    expect(JSON.parse(String(init.body))).toEqual({
      client_id: CLIENT,
      code: 'code_1',
      code_verifier: 'verifier_1',
      redirect_uri: 'http://localhost:3000${client.callbackPath}',
    })
    expect(readVerifier().verifier).toBeNull()
  })

  it('bounds the exchange with a deadline of its own', async () => {
    rememberVerifier('verifier_1', '/')
    const fetchMock = answer(200, {
      expires_at: 1_700_000_000_000,
    })
    vi.stubGlobal('fetch', fetchMock)

    await completeSignIn(CLIENT, 'code_1')

    const [, init] = call(fetchMock)

    expect(init.signal).toBeInstanceOf(AbortSignal)
    expect(init.signal?.aborted).toBe(false)
  })

  it('raises the refusal the API sent as an AuthError, code and status kept', async () => {
    rememberVerifier('verifier_1', '/')
    vi.stubGlobal(
      'fetch',
      answer(401, {
        code: 'oauth.invalid_grant',
        message: 'Invalid or expired grant.',
        status_code: 401,
      }),
    )

    const exchange = completeSignIn(CLIENT, 'code_1')

    await expect(exchange).rejects.toBeInstanceOf(AuthError)
    await expect(exchange).rejects.toMatchObject({
      code: 'oauth.invalid_grant',
      message: 'Invalid or expired grant.',
      statusCode: 401,
    })
    expect(readVerifier().verifier).toBe('verifier_1')
  })

  it('raises an AuthError with no code when the answer is not JSON', async () => {
    rememberVerifier('verifier_1', '/')
    vi.stubGlobal('fetch', answer(502, 'Bad Gateway'))

    await expect(completeSignIn(CLIENT, 'code_1')).rejects.toMatchObject({
      code: undefined,
      statusCode: 502,
    })
  })

  it('asks nothing when this browser did not start the sign-in', async () => {
    const fetchMock = answer(200, {})
    vi.stubGlobal('fetch', fetchMock)

    await expect(completeSignIn(CLIENT, 'code_1')).rejects.toThrow(Error)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('refuses a client the registry does not know', async () => {
    await expect(completeSignIn('unknown', 'code_1')).rejects.toThrow(Error)
  })
})

describe('refreshSession', () => {
  it('answers with the renewed session, sending the cookie under a deadline', async () => {
    const fetchMock = answer(200, {
      expires_at: 1_700_000_000_000,
    })
    vi.stubGlobal('fetch', fetchMock)

    expect(await refreshSession('product')).toEqual({
      expires_at: 1_700_000_000_000,
    })

    const [url, init] = call(fetchMock)

    expect(url).toBe('http://localhost:3000/api/v1/auth/refresh?client_id=product')
    expect(init.method).toBe('POST')
    expect(init.credentials).toBe('include')
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it.each([
    'oauth.invalid_grant',
    'access.unauthorized',
  ])('answers null when the API refuses to renew with %s', async (code) => {
    vi.stubGlobal(
      'fetch',
      answer(401, {
        code,
        message: 'Unauthorized.',
        status_code: 401,
      }),
    )

    expect(await refreshSession('product')).toBeNull()
  })

  it.each([
    [
      429,
      'TOO_MANY_REQUESTS',
    ],
    [
      503,
      'SERVICE_UNAVAILABLE',
    ],
  ])('rejects on a %i, which is not a refusal of the session', async (status, code) => {
    vi.stubGlobal(
      'fetch',
      answer(status, {
        code,
        message: 'Not now',
        status_code: status,
      }),
    )

    const renewal = refreshSession('product')

    await expect(renewal).rejects.toBeInstanceOf(AuthError)
    await expect(renewal).rejects.toMatchObject({
      code,
      statusCode: status,
    })
  })

  it('rejects when no answer arrives, which says nothing about the session', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(refreshSession('product')).rejects.toBeInstanceOf(TypeError)
  })
})

describe('the deadline of a request', () => {
  /** A fetch that answers nothing, and gives up only when its signal aborts. */
  function silence() {
    return vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(init.signal?.reason)
          })
        }),
    )
  }

  /**
   * The deadline is the platform's \`AbortSignal.timeout\`, whose clock jsdom
   * keeps out of reach of fake timers; it is replaced by one this case fires,
   * so the case proves the budget asked for and what its expiry does.
   */
  it.each([
    [
      'the exchange',
      () => {
        rememberVerifier('verifier_1', '/')

        return completeSignIn(CLIENT, 'code_1')
      },
    ],
    [
      'a renewal',
      () => refreshSession('product'),
    ],
  ])('gives up on %s the API never answers, once the deadline passes', async (_, request) => {
    const deadline = new AbortController()
    const timeout = vi
      .spyOn(AbortSignal, 'timeout')
      .mockReturnValue(deadline.signal)
    vi.stubGlobal('fetch', silence())

    const pending = request()

    expect(timeout).toHaveBeenCalledWith(TIMEOUT_MILLISECONDS)

    deadline.abort(new DOMException('The operation timed out.', 'TimeoutError'))

    await expect(pending).rejects.toMatchObject({
      name: 'TimeoutError',
    })
  })
})

`
}

const SESSION_CONTEXT_TEST = `import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useSession } from '@/react/provider/session-context.js'

describe('useSession', () => {
  it('refuses to answer outside AuthProvider, where no session can exist', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    expect(() => renderHook(() => useSession())).toThrow(
      'useSession must be used inside <AuthProvider>',
    )
  })
})
`

/**
 * The provider in the phases a load can be in, with the auth client replaced
 * at its boundary: no session, a session, a code coming back, and a renewal
 * that succeeds, is refused, or gets no answer at all.
 */
function renderAuthProviderTest(client: TestClient): string {
  return `import { act, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { AuthProvider } from '@/react/provider/auth-provider.js'
import {
  type SessionContextValue,
  useSession,
} from '@/react/provider/session-context.js'
import {
  beginSignIn,
  completeSignIn,
  refreshSession,
} from '@/react/session/auth.client.js'
import { readSession, writeSession } from '@/react/session/session.js'

vi.mock('@/react/session/auth.client.js')

const LATER = Date.now() + 3_600_000

let current: SessionContextValue | undefined

function Probe() {
  current = useSession()

  return 'signed in'
}

function mount() {
  current = undefined

  return render(
    <AuthProvider client="${client.name}" pending="signing in">
      <Probe />
    </AuthProvider>,
  )
}

describe('AuthProvider', () => {
  it('sends a load with no session to sign-in, showing only what is pending', async () => {
    mount()

    expect(screen.getByText('signing in')).toBeDefined()
    await waitFor(() => {
      expect(beginSignIn).toHaveBeenCalledWith('${client.name}')
    })
  })

  it('starts a sign-in carrying the hint a link asked for, even under a session', async () => {
    writeSession({
      expires_at: LATER,
    })
    window.history.replaceState(null, '', '/?login_hint=invitation%3Aa-token')

    mount()

    expect(screen.getByText('signing in')).toBeDefined()
    await waitFor(() => {
      expect(beginSignIn).toHaveBeenCalledWith('${client.name}', {
        loginHint: 'invitation:a-token',
      })
    })
  })

  it('renders the app under the session it already has', () => {
    writeSession({
      expires_at: LATER,
    })

    mount()

    expect(screen.getByText('signed in')).toBeDefined()
    expect(current?.session).toEqual({
      expires_at: LATER,
    })
    expect(beginSignIn).not.toHaveBeenCalled()
  })

  it('exchanges the code it comes back with, and returns to where the person was', async () => {
    window.history.replaceState(null, '', '${client.callbackPath}?code=code_1')
    vi.mocked(completeSignIn).mockResolvedValue({
      returnTo: '/orders?page=2',
      session: {
        expires_at: LATER,
      },
    })

    mount()

    expect(await screen.findByText('signed in')).toBeDefined()
    expect(completeSignIn).toHaveBeenCalledWith('${client.name}', 'code_1')
    expect(window.location.pathname + window.location.search).toBe(
      '/orders?page=2',
    )
    expect(readSession()).toEqual({
      expires_at: LATER,
    })
  })

  it('starts over when the exchange is refused', async () => {
    window.history.replaceState(null, '', '${client.callbackPath}?code=code_2')
    vi.mocked(completeSignIn).mockRejectedValue(new Error('refused'))

    mount()

    await waitFor(() => {
      expect(beginSignIn).toHaveBeenCalledWith('${client.name}')
    })
    expect(screen.getByText('signing in')).toBeDefined()
  })

  it('renews a session about to end, and keeps the renewed one', async () => {
    writeSession({
      expires_at: Date.now() + 1000,
    })
    vi.mocked(refreshSession).mockResolvedValue({
      expires_at: LATER,
    })

    mount()

    await waitFor(() => {
      expect(current?.session).toEqual({
        expires_at: LATER,
      })
    })
    expect(readSession()).toEqual({
      expires_at: LATER,
    })
  })

  it('signs in again when the API refuses to renew', async () => {
    writeSession({
      expires_at: Date.now() + 1000,
    })
    vi.mocked(refreshSession).mockResolvedValue(null)

    mount()

    await waitFor(() => {
      expect(beginSignIn).toHaveBeenCalledWith('${client.name}')
    })
    expect(readSession()).toBeNull()
  })

  /**
   * No answer is not a refusal: the person stays signed in, and the failure
   * is handled — an unhandled rejection here fails the run.
   */
  it('keeps the session when the renewal gets no answer', async () => {
    const expiresAt = Date.now() + 1000
    writeSession({
      expires_at: expiresAt,
    })
    let renewal: Promise<never> | undefined
    vi.mocked(refreshSession).mockImplementation(() => {
      renewal = Promise.reject(new TypeError('Failed to fetch'))

      return renewal
    })

    mount()

    await waitFor(() => {
      expect(renewal).toBeDefined()
    })
    // The provider's handler was attached to the renewal before this one, so
    // once it settles here the provider has already decided.
    await act(async () => {
      await expect(renewal).rejects.toBeInstanceOf(TypeError)
    })

    expect(refreshSession).toHaveBeenCalledTimes(1)
    expect(screen.getByText('signed in')).toBeDefined()
    expect(current?.session).toEqual({
      expires_at: expiresAt,
    })
    expect(beginSignIn).not.toHaveBeenCalled()
  })

  it('ends a session the API stopped accepting without asking it anything', async () => {
    writeSession({
      expires_at: LATER,
    })

    mount()
    act(() => current?.expire())

    expect(screen.getByText('signing in')).toBeDefined()
    expect(readSession()).toBeNull()
    await waitFor(() => {
      expect(beginSignIn).toHaveBeenCalledWith('${client.name}')
    })
  })
})
`
}

/** What the hook decides on its own, whoever asks: a load signed out goes nowhere, and the callback is never a page. */
function renderSessionPhaseTest(client: TestClient): string {
  return `import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useSessionPhase } from '@/react/provider/use-session-phase.js'
import { beginSignIn, completeSignIn } from '@/react/session/auth.client.js'
import { rememberVerifier, writeSession } from '@/react/session/session.js'

vi.mock('@/react/session/auth.client.js')

const LATER = Date.now() + 3_600_000

function address() {
  return window.location.pathname + window.location.search
}

describe('useSessionPhase', () => {
  it('says a load is signed out, and leaves what to do about it to the caller', () => {
    const { result } = renderHook(() => useSessionPhase('${client.name}'))

    expect(result.current).toEqual({
      kind: 'signed-out',
    })
    expect(beginSignIn).not.toHaveBeenCalled()
  })

  it('goes back to the page the person was on when the exchange is refused', async () => {
    window.history.replaceState(null, '', '${client.callbackPath}?code=code_1')
    rememberVerifier('verifier_1', '/orders?page=2')
    vi.mocked(completeSignIn).mockRejectedValue(new Error('refused'))

    const { result } = renderHook(() => useSessionPhase('${client.name}'))

    await waitFor(() => {
      expect(result.current.kind).toBe('signed-out')
    })
    expect(completeSignIn).toHaveBeenCalled()
    expect(address()).toBe('/orders?page=2')
  })

  it('leaves a callback that brought no code, keeping the session there is', () => {
    window.history.replaceState(null, '', '${client.callbackPath}?error=access_denied')
    rememberVerifier('verifier_1', '/orders?page=2')
    writeSession({
      expires_at: LATER,
    })

    const { result } = renderHook(() => useSessionPhase('${client.name}'))

    expect(result.current).toEqual({
      kind: 'ready',
      session: {
        expires_at: LATER,
      },
    })
    expect(address()).toBe('/orders?page=2')
  })
})
`
}

/**
 * The `oauth-clients` package — the OAuth client registry, and the runtime that uses
 * it.
 *
 * It has two entry points on purpose. The root is pure data and pure functions:
 * no React, no DOM, no `import.meta.env`. That is what lets the API import the
 * same module the browser does, so a client added on one side cannot be missing
 * on the other — the failure this package exists to prevent is a `redirect_uri`
 * the API refuses in production because two lists drifted.
 *
 * `/react` is the browser half, exported as source because only a bundler ever
 * reads it. Building it with the backend config would need DOM types the API
 * has no business carrying.
 */
export function generateOAuthClientsFiles(context: {
  features: Features
  /** The sign-in screen's words: their locales. */
  baseLocale: SupportedLocale
  locales: readonly SupportedLocale[]
  scope: string
  /** The applications allowed to start a sign-in, from `create`. */
  clients: {
    callbackPath: string
    name: string
    organizationKind: OrganizationKind
    signInLayout: SignInLayout
  }[]
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
}): GeneratedFiles {
  const company = context.features.has('company')
  const openSignUp = context.features.has('open_sign_up')
  const first = context.clients[0]
  const exampleClient = company ? 'console' : 'backoffice'
  const clients = [
    ...context.clients.map(
      (client) => `  ${client.name}: {
    callbackPath: '${client.callbackPath}',
    ${actsFor(company)}: '${client.organizationKind}',
    scopes: [],
    signInLayout: '${client.signInLayout}',
  },`,
    ),
    ...(company
      ? []
      : [
          CUSTOMER_CLIENT_ENTRY,
        ]),
  ].join('\n')

  const files: GeneratedFiles = {
    // The package is dual — a data half and a React half — and Biome takes one
    // config per package rather than one per folder. The frontend rules are
    // the right ones here: `src/react` is browser code, and the backend gates
    // it would otherwise inherit from the repository root read `Date.now()` in
    // a session-expiry check as an ambient clock.
    'biome.jsonc': renderBiomeConfig({
      kind: 'frontend',
      nested: true,
      scope: context.scope,
    }),
    'package.json': renderManifest({
      dependencies: sortedRecord(context.dependencies),
      devDependencies: sortedRecord(context.devDependencies),
      // Conditions are matched in the order written, so `development` has to
      // come before `default`: Vite's dev server and Vitest read the source
      // (no build before `pnpm dev`), a build and Node read dist.
      exports: {
        // biome-ignore assist/source/useSortedKeys: export conditions match in order
        '.': {
          types: './dist/index.d.ts',
          development: './src/index.ts',
          import: './dist/index.js',
          default: './dist/index.js',
        },
        // biome-ignore assist/source/useSortedKeys: export conditions match in order
        './e2e': {
          types: './dist/e2e/index.d.ts',
          development: './src/e2e/index.ts',
          import: './dist/e2e/index.js',
          default: './dist/e2e/index.js',
        },
        // biome-ignore assist/source/useSortedKeys: export conditions match in order
        './i18n': {
          types: './dist/i18n/index.d.ts',
          development: './src/i18n/index.ts',
          import: './dist/i18n/index.js',
          default: './dist/i18n/index.js',
        },
        // biome-ignore assist/source/useSortedKeys: export conditions match in order
        './react': {
          types: './dist/react/index.d.ts',
          development: './src/react/index.tsx',
          import: './dist/react/index.js',
          default: './dist/react/index.js',
        },
      },
      main: './dist/index.js',
      name: `${context.scope}/oauth-clients`,
      peerDependencies: {
        react: '>=19',
      },
      private: true,
      scripts: {
        alias: 'tsc-alias -p tsconfig.build.json',
        build: 'tsc -b tsconfig.build.json && tsc-alias -p tsconfig.build.json',
        test: 'vitest run',
        'test:coverage': 'vitest run --coverage',
        typecheck: 'tsc --noEmit',
      },
      sideEffects: false,
      type: 'module',
      types: './dist/index.d.ts',
      version: '0.0.0',
    }),
    'README.md': `# ${context.scope}/oauth-clients

Which applications may sign a person in, and the browser runtime that does it.

## One registry, both sides

\`\`\`ts
// the API, validating a redirect target
import { oauthClients } from '${context.scope}/oauth-clients'

OAuthModule.register((config) => ({
  clients: oauthClients({ ${exampleClient}: config.get('${originEnvName(exampleClient)}') }),
  signInUrl: config.get('AUTH_APP_URL'),
}))
\`\`\`

\`\`\`tsx
// a product app, holding no auth code of its own
import { AuthProvider } from '${context.scope}/oauth-clients/react'

<AuthProvider client="${exampleClient}">
  <Outlet />
</AuthProvider>
\`\`\`

Adding a client is one entry in \`src/clients.constants.ts\`, and both sides see it. That
is the thing two repositories cannot do, and the reason this is a package rather
than a constant copied into each app.

## The sign-in screen's words

\`src/i18n/<locale>/sign-in/\` holds the words of the sign-in screen. The
sign-in app's catalogue reads them as \`iam.signIn\`
(\`\${context.scope}/oauth-clients/i18n\`), and every app's E2E suite signs a
person in with the same words (\`\${context.scope}/oauth-clients/e2e\`:
\`signIn\`, \`signInHeading\`). An app never
imports another app's catalogue: what two apps read has one owner, here.

## Why the origin is not in here

A \`redirect_uri\` is matched exactly by the authorization server, and it
differs per environment. The registry holds the **path**; the origin arrives
from configuration on whichever side is asking — \`window.location.origin\` in
the browser, \`<CLIENT>_ORIGIN\` in the API. Hard-coding it here would make this
file environment-specific, and it is the one file that must not be.
`,
    'src/clients.constants.ts': `import type { OAuthClientConfig } from '@/clients.types.js'

/** Every application that may sign a person in, by client id: the one list both sides read. */
export const CLIENTS = {
${clients}
} satisfies Record<string, OAuthClientConfig>
`,
    'src/clients.ts': `import { CLIENTS } from '@/clients.constants.js'
import type { OAuthClientConfig } from '@/clients.types.js'

export type ClientId = keyof typeof CLIENTS

/** A registered client's configuration; \`undefined\` for an id the registry does not hold. */
export function getClient(id: string): OAuthClientConfig | undefined {
  return (CLIENTS as Record<string, OAuthClientConfig | undefined>)[id]
}
${
  openSignUp
    ? `
/**
 * Whether a person may open an account through this client.${
   company
     ? ` Signing up
 * founds a customer organization, so only a client acting for customers
 * offers it: the backoffice, acting for the platform, never does, and an
 * unknown id is closed.`
     : ` Only the
 * customers' does: the team enters the backoffice by invitation, and an
 * unknown id is closed.`
} The sign-in screen reads it to hide the way to sign
 * up; the API refuses the account itself (\`iam.sign_up_closed\`), in the IAM
 * domain's own rule.
 */
export function opensSignUp(id: string): boolean {
  return getClient(id)?.${actsFor(company)} === 'customer'
}
`
    : ''
}`,
    'src/clients.types.ts': `/**
 * How the auth application frames its screens for this client: \`split\` puts
 * the form beside a brand panel (a product people sign up to), \`centered\` is
 * the form alone in the middle of the page (an internal tool).
 */
export type SignInLayout = 'centered' | 'split'

${
  company
    ? `/**
 * The kind of organization a session of this client acts for: a customer's
 * in the console, the platform in the backoffice. Step 2 of signing in reads
 * it to resolve the scope.
 */
export type OrganizationKind = 'customer' | 'platform'

export type OAuthClientConfig = {
  callbackPath: string
  organizationKind: OrganizationKind
  scopes: string[]
  signInLayout: SignInLayout
}
`
    : `/**
 * Whose role a person uses through this client: the customer's in the
 * product, the team's in the backoffice.
 */
export type RoleAudience = 'customer' | 'platform'

export type OAuthClientConfig = {
  callbackPath: string
  roleAudience: RoleAudience
  scopes: string[]
  signInLayout: SignInLayout
}
`
}`,
    'src/index.ts': `export { CLIENTS } from '@/clients.constants.js'
export type { ClientId } from '@/clients.js'
export { ${openSignUp ? 'getClient, opensSignUp' : 'getClient'} } from '@/clients.js'
export type {
  OAuthClientConfig,
  ${company ? 'OrganizationKind,\n  SignInLayout' : 'RoleAudience,\n  SignInLayout'},
} from '@/clients.types.js'
export { clientRedirectUri, oauthClients } from '@/oauth-clients.js'
`,
    'src/oauth-clients.ts': `import { getClient } from '@/clients.js'
import { CLIENTS } from '@/clients.constants.js'

/**
 * The absolute URL the authorization server must have registered.
 *
 * Unknown client ids answer \`null\` rather than throwing: this module is read
 * at API boot to build the client list, and one unregistered name should leave
 * that client out, not stop the process from starting.
 */
export function clientRedirectUri(
  client: string,
  origin: string,
): string | null {
  const callbackPath = getClient(client)?.callbackPath

  return callbackPath === undefined
    ? null
    : new URL(callbackPath, origin).toString()
}

/**
 * The client list in the shape \`OAuthModule\` expects.
 *
 * A client with no origin configured is left out rather than registered with a
 * guessed URL: an unregistered client fails loudly at sign-in, while a wrong
 * \`redirect_uri\` is an open door.
 */
export function oauthClients(
  origins: Record<string, string | undefined>,
): {
  id: string
  redirectUris: string[]
  scopes: string[]
}[] {
  return Object.entries(CLIENTS).flatMap(([id, config]) => {
    const origin = origins[id]
    const redirectUri = origin ? clientRedirectUri(id, origin) : null

    if (!redirectUri) {
      return []
    }

    return [
      {
        id,
        redirectUris: [
          redirectUri,
        ],
        scopes: config.scopes,
      },
    ]
  })
}
`,
    'src/react/index.tsx': `export { AuthProvider } from '@/react/provider/auth-provider.js'
export type { SessionContextValue } from '@/react/provider/session-context.js'
export { SessionContext, useSession } from '@/react/provider/session-context.js'
export { isSessionEnded } from '@/react/session-ended/session-ended.js'
export { configureAuthClient } from '@/react/session/auth.client.js'
export type { Session } from '@/react/session/session.js'
export { endSession, renewSession } from '@/react/session/session-control.js'
`,
    'src/react/provider/auth-provider.tsx': `import { type ReactNode, useEffect } from 'react'

import type { ClientId } from '@/clients.js'

import { beginSignIn } from '@/react/session/auth.client.js'
import { SessionContext } from '@/react/provider/session-context.js'
import { useSessionPhase } from '@/react/provider/use-session-phase.js'
import { endSession } from '@/react/session/session-control.js'

/**
 * Everything a product application knows about authentication.
 *
 * Wrapping the tree is the whole integration: no route, no storage access and
 * no token handling belongs to the application itself. The sign-in screens live
 * in one place, the auth application, and this decides when to go there.
 */
export function AuthProvider({
  children,
  client,
  pending = null,
}: {
  children: ReactNode
  client: ClientId
  pending?: ReactNode
}) {
  const phase = useSessionPhase(client)
  const signedOut = phase.kind === 'signed-out'

  useEffect(() => {
    if (signedOut) {
      void beginSignIn(client)
    }
  }, [
    client,
    signedOut,
  ])

  if (phase.kind !== 'ready') {
    return pending
  }

  return (
    <SessionContext
      value={{
        expire: endSession,
        session: phase.session,
      }}
    >
      {children}
    </SessionContext>
  )
}
`,
    'src/react/provider/session-context.test.ts': SESSION_CONTEXT_TEST,
    'src/react/provider/session-context.ts': `import { createContext, use } from 'react'

import type { Session } from '@/react/session/session.js'

export type SessionContextValue = {
  /**
   * Forgets the session and sends the browser to sign-in, which brings the
   * person back to this address. It asks the API nothing: the session it would
   * ask about is already gone.
   */
  expire: () => void
  session: Session
}

export const SessionContext = createContext<SessionContextValue | null>(null)

/**
 * The session, inside a tree \`AuthProvider\` has already decided is signed in.
 *
 * It throws rather than returning null: below the provider the session always
 * exists, and a nullable value here would push a check into every consumer for
 * a state that cannot happen.
 */
export function useSession(): SessionContextValue {
  const value = use(SessionContext)

  if (!value) {
    throw new Error('useSession must be used inside <AuthProvider>')
  }

  return value
}
`,
    'src/react/provider/use-session-phase.ts': `import { useEffect, useState } from 'react'

import { type ClientId, getClient } from '@/clients.js'

import { beginSignIn, completeSignIn } from '@/react/session/auth.client.js'
import {
  clearSession,
  readSession,
  readVerifier,
  type Session,
  writeSession,
} from '@/react/session/session.js'
import {
  endSession,
  renewSession,
  watchSession,
} from '@/react/session/session-control.js'

const RENEW_MARGIN = 60_000

/**
 * A renewal that failed without a refusal — a 5xx, a rate limit, no answer,
 * the deadline — says nothing about the session, so it stays as it is. Only
 * the onRejected half of the renewal lands here, so a failure of the handler
 * itself is never taken for one. The next request that finds the session
 * over asks for a renewal again.
 */
function keepSession() {
  return undefined
}

const pendingExchanges = new Map<
  string,
  ReturnType<typeof completeSignIn>
>()

export type SessionPhase =
  | {
      kind: 'callback'
      code: string | null
    }
  | {
      kind: 'ready'
      session: Session
    }
  | {
      kind: 'signed-out'
    }
  | {
      kind: 'signing-in'
      login_hint: string
    }

function phaseOf(session: Session | null): SessionPhase {
  return session
    ? {
        kind: 'ready',
        session,
      }
    : {
        kind: 'signed-out',
      }
}

function resolvePhase(client: ClientId): SessionPhase {
  const url = new URL(window.location.href)
  const onCallback = url.pathname === getClient(client)?.callbackPath
  const code = onCallback ? url.searchParams.get('code') : null

  if (code) {
    return {
      code,
      kind: 'callback',
    }
  }

  // A link asking the sign-in application for a step (an invitation) starts
  // a sign-in even under a session: who accepts may be someone else, and the
  // step is the auth application's to decide, read from the server.
  const hint = url.searchParams.get('login_hint')

  if (hint) {
    return {
      kind: 'signing-in',
      login_hint: hint,
    }
  }

  return onCallback
    ? {
        code: null,
        kind: 'callback',
      }
    : phaseOf(readSession())
}

/** The callback is never a page: the browser goes back to where the person was. */
function leaveCallback() {
  window.history.replaceState(null, '', readVerifier().returnTo)
}

/**
 * Where this load stands with the session: coming back from the sign-in,
 * going to it for a step a link asked for, signed in — renewed in time — or
 * signed out. What to do when signed out is the caller's.
 */
export function useSessionPhase(client: ClientId): SessionPhase {
  const [
    phase,
    setPhase,
  ] = useState<SessionPhase>(() => resolvePhase(client))

  // A request may renew the session, or find it over, before the timer does.
  useEffect(
    () =>
      watchSession((session) => {
        setPhase(phaseOf(session))
      }),
    [],
  )

  useEffect(() => {
    if (phase.kind === 'signed-out') {
      return
    }

    if (phase.kind === 'signing-in') {
      void beginSignIn(client, {
        loginHint: phase.login_hint,
      })

      return
    }

    if (phase.kind === 'callback') {
      if (phase.code === null) {
        leaveCallback()
        setPhase(phaseOf(readSession()))

        return
      }

      let cancelled = false
      const exchange =
        pendingExchanges.get(phase.code) ?? completeSignIn(client, phase.code)

      pendingExchanges.set(phase.code, exchange)

      void exchange
        .then(({ returnTo, session }) => {
          if (cancelled) {
            return
          }

          writeSession(session)
          window.history.replaceState(null, '', returnTo)
          setPhase(phaseOf(session))
        })
        .catch(() => {
          if (!cancelled) {
            clearSession()
            leaveCallback()
            setPhase(phaseOf(null))
          }
        })

      return () => {
        cancelled = true
      }
    }

    const delay = Math.max(0, phase.session.expires_at - Date.now() - RENEW_MARGIN)
    const timer = window.setTimeout(() => {
      void renewSession(client).then((accepted) => {
        if (!accepted) {
          endSession()
        }
      }, keepSession)
    }, delay)

    return () => {
      window.clearTimeout(timer)
    }
  }, [
    client,
    phase,
  ])

  return phase
}
`,
    'src/react/session-ended/session-ended.test.ts': SESSION_ENDED_TEST,
    'src/react/session-ended/session-ended.ts': SESSION_ENDED,
    'src/react/session/auth.client.constants.ts': `/**
 * The budget of one request: an authorization server that never answers
 * fails the sign-in instead of holding the page on \`pending\`.
 */
export const TIMEOUT_MILLISECONDS = 10_000
`,
    'src/react/session/auth.client.ts': `import { getClient } from '@/clients.js'
import { clientRedirectUri } from '@/oauth-clients.js'

import { TIMEOUT_MILLISECONDS } from '@/react/session/auth.client.constants.js'
import { createVerifier, deriveChallenge } from '@/react/session/pkce.js'
import {
  clearVerifier,
  readVerifier,
  rememberVerifier,
  type Session,
} from '@/react/session/session.js'

/** The API's address, set once by \`configureAuthClient\` from the stage's \`/config.json\`. */
let apiBaseUrl: string | undefined

/**
 * Points the auth client at the API: called once from the app's \`main.tsx\`
 * with the \`apiBaseUrl\` of the stage's \`/config.json\`, before the first
 * render. The build is the same in every stage, so the address is never
 * compiled in.
 */
export function configureAuthClient(options: { apiBaseUrl: string }): void {
  apiBaseUrl = options.apiBaseUrl
}

/**
 * A refusal of the authorization server, as the API answered it: its status,
 * its code and its message, nothing rewritten — the fields \`apiExceptionOf\`
 * of \`@turystack/react-i18n\` reads, so the app words it by its code like any
 * other refusal.
 */
export class AuthError extends Error {
  readonly code: string | undefined
  /** How long the API asked to wait (\`Retry-After\`), when it said. */
  readonly retryAfterMilliseconds: number | undefined
  readonly statusCode: number

  constructor(
    statusCode: number,
    code: string | undefined,
    message: string,
    retryAfterMilliseconds?: number,
  ) {
    super(message)
    this.name = 'AuthError'
    this.code = code
    this.retryAfterMilliseconds = retryAfterMilliseconds
    this.statusCode = statusCode
  }
}

/** \`Retry-After\` in either of its forms, seconds or an HTTP date, as a wait. */
function readRetryAfter(value: string | null): number | undefined {
  const text = value?.trim()

  if (!text) {
    return undefined
  }

  const inSeconds = /^\\d+$/u.test(text)

  if (inSeconds) {
    return Number(text) * 1000
  }

  const at = Date.parse(text)
  const unreadable = Number.isNaN(at)

  return unreadable ? undefined : Math.max(0, at - Date.now())
}

type EnvelopeField = 'code' | 'message'

function field(body: unknown, name: EnvelopeField): string | undefined {
  const value: unknown =
    typeof body === 'object' && body !== null ? Reflect.get(body, name) : undefined

  return typeof value === 'string' ? value : undefined
}

async function readAuthError(response: Response): Promise<AuthError> {
  const body: unknown = await response.json().catch(() => null)

  return new AuthError(
    response.status,
    field(body, 'code'),
    field(body, 'message') ?? \`Request failed with status \${response.status}\`,
    readRetryAfter(response.headers.get('retry-after')),
  )
}

function endpoint(path: string): string {
  if (apiBaseUrl === undefined) {
    throw new Error('configureAuthClient() was not called: main.tsx configures it from /config.json')
  }

  return new URL(\`api/v1/auth/\${path}\`, apiBaseUrl).toString()
}

/** Where the authorization server sends this page's browser back to. */
function ownRedirectUri(client: string): string {
  const redirectUri = clientRedirectUri(client, window.location.origin)

  if (redirectUri === null) {
    throw new Error(\`Unknown OAuth client: \${client}\`)
  }

  return redirectUri
}

/**
 * Sends the browser to the authorization server, which sends it to sign-in.
 * A \`loginHint\` is kept on the server's transaction for the sign-in
 * application; the address remembered to come back to drops the
 * \`login_hint\` that asked for it, so the return starts no second sign-in.
 */
export async function beginSignIn(
  client: string,
  options: {
    loginHint?: string
  } = {},
): Promise<void> {
  const redirectUri = ownRedirectUri(client)
  const scopes = getClient(client)?.scopes ?? []
  const verifier = createVerifier()
  const challenge = await deriveChallenge(verifier)
  const back = new URLSearchParams(window.location.search)

  back.delete('login_hint')

  const query = back.toString()

  // The callback is where a hinted sign-in starts, never a page to return to.
  rememberVerifier(
    verifier,
    window.location.pathname === new URL(redirectUri).pathname
      ? '/'
      : \`\${window.location.pathname}\${query === '' ? '' : \`?\${query}\`}\`,
  )

  const url = new URL(endpoint('authorize'))
  url.searchParams.set('client_id', client)
  url.searchParams.set('code_challenge', challenge)
  url.searchParams.set('code_challenge_method', 'S256')
  url.searchParams.set('redirect_uri', redirectUri)

  if (scopes.length > 0) {
    url.searchParams.set('scope', scopes.join(' '))
  }

  if (options.loginHint) {
    url.searchParams.set('login_hint', options.loginHint)
  }

  window.location.assign(url.toString())
}

/** Exchanges the code the authorization server sent back. */
export async function completeSignIn(
  client: string,
  code: string,
): Promise<{
  returnTo: string
  session: Session
}> {
  const redirectUri = ownRedirectUri(client)
  const { returnTo, verifier } = readVerifier()

  if (!verifier) {
    throw new Error('This sign-in did not start here. Try again.')
  }

  const response = await fetch(endpoint('token'), {
    body: JSON.stringify({
      client_id: client,
      code,
      code_verifier: verifier,
      redirect_uri: redirectUri,
    }),
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
    },
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MILLISECONDS),
  })

  if (!response.ok) {
    throw await readAuthError(response)
  }

  clearVerifier()

  return {
    returnTo,
    session: (await response.json()) as Session,
  }
}

/**
 * The codes the API refuses a renewal with: \`oauth.invalid_grant\` when there
 * is no refresh cookie, \`access.unauthorized\` when the refresh token is
 * expired, revoked or not one. Only these end the session; anything else — a
 * 5xx, a 429 — says nothing about it.
 */
const REFUSED_RENEWAL = new Set([
  'access.unauthorized',
  'oauth.invalid_grant',
])

/**
 * The renewed session, or \`null\` when the API refused to renew it. A
 * failure that is not a refusal — a 5xx, a rate limit, no answer, the
 * deadline — rejects, and the session it could not renew stays. The API
 * keeps one pair of cookies per client on its host, so the app names its
 * own: renewing it leaves another app's session alone.
 */
export async function refreshSession(client: string): Promise<Session | null> {
  const url = new URL(endpoint('refresh'))

  url.searchParams.set('client_id', client)

  const response = await fetch(url.toString(), {
    credentials: 'include',
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MILLISECONDS),
  })

  if (response.ok) {
    return (await response.json()) as Session
  }

  const error = await readAuthError(response)
  const refused = REFUSED_RENEWAL.has(error.code ?? '')

  if (refused) {
    return null
  }

  throw error
}
`,
    'src/react/session/pkce.test.ts': PKCE_TEST,
    'src/react/session/pkce.ts': `const VERIFIER_BYTES = 32

function base64url(bytes: Uint8Array): string {
  let binary = ''

  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }

  return btoa(binary)
    .replace(/\\+/gu, '-')
    .replace(/\\//gu, '_')
    .replace(/=+$/u, '')
}

export function createVerifier(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(VERIFIER_BYTES)))
}

export async function deriveChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(verifier),
  )

  return base64url(new Uint8Array(digest))
}
`,
    'src/react/session/session-control.test.ts': SESSION_CONTROL_TEST,
    'src/react/session/session-control.ts': SESSION_CONTROL,
    'src/react/session/session.test.ts': SESSION_TEST,
    'src/react/session/session.ts': `export type Session = {
  expires_at: number
}

const KEY = 'session.expires'
const VERIFIER_KEY = 'session.verifier'
const RETURN_KEY = 'session.return-to'

function safely<T>(read: () => T, fallback: T): T {
  try {
    return read()
  } catch {
    return fallback
  }
}

export function readSession(): Session | null {
  return safely(() => {
    const raw = localStorage.getItem(KEY)

    if (!raw) {
      return null
    }

    const expiresAt = Number.parseInt(raw, 10)
    const readable = Number.isFinite(expiresAt)
    const now = Date.now()
    const alive = readable && expiresAt > now

    return alive
      ? {
          expires_at: expiresAt,
        }
      : null
  }, null)
}

export function writeSession(session: Session): void {
  safely(() => localStorage.setItem(KEY, String(session.expires_at)), undefined)
}

export function clearSession(): void {
  safely(() => localStorage.removeItem(KEY), undefined)
}

// Storage is the page's: only an address of this app is a way back.
function ownAddress(value: string | null): string {
  return safely(() => {
    const { origin } = window.location
    const own = value !== null && new URL(value, origin).origin === origin

    return own ? value : '/'
  }, '/')
}

export function rememberVerifier(verifier: string, returnTo: string): void {
  safely(() => {
    sessionStorage.setItem(VERIFIER_KEY, verifier)
    sessionStorage.setItem(RETURN_KEY, returnTo)
  }, undefined)
}

export function readVerifier(): {
  returnTo: string
  verifier: string | null
} {
  return safely(() => {
    const verifier = sessionStorage.getItem(VERIFIER_KEY)
    const returnTo = ownAddress(sessionStorage.getItem(RETURN_KEY))

    return {
      returnTo,
      verifier,
    }
  }, {
    returnTo: '/',
    verifier: null,
  })
}

export function clearVerifier(): void {
  safely(() => {
    sessionStorage.removeItem(VERIFIER_KEY)
    sessionStorage.removeItem(RETURN_KEY)
  }, undefined)
}
`,
    'tsconfig.build.json': `${JSON.stringify(
      {
        compilerOptions: {
          allowImportingTsExtensions: false,
          composite: true,
          declaration: true,
          declarationMap: true,
          noEmit: false,
          outDir: './dist',
          rootDir: './src',
          tsBuildInfoFile: './dist/.tsbuildinfo',
        },
        exclude: [
          'node_modules',
          'dist',
          '**/*.test.ts',
          '**/*.test.tsx',
        ],
        extends: './tsconfig.json',
        // The setup at the root runs the specs; it is no part of the build.
        include: [
          'src/**/*.ts',
          'src/**/*.tsx',
        ],
      },
      null,
      2,
    )}\n`,
    'tsconfig.json': `${JSON.stringify(
      {
        compilerOptions: {
          paths: {
            '@/*': [
              './src/*',
            ],
          },
        },
        exclude: [
          'node_modules',
          'dist',
        ],
        extends: '@turystack/frontend-config/tsconfig.web.json',
        include: [
          'src/**/*.ts',
          'src/**/*.tsx',
          'vitest.setup.ts',
        ],
      },
      null,
      2,
    )}\n`,
    'vitest.config.ts': VITEST_CONFIG,
    'vitest.setup.ts': TEST_SETUP,
    ...generateSignInFiles({
      baseLocale: context.baseLocale,
      features: context.features,
      locales: context.locales,
    }),
  }

  if (first) {
    files['src/clients.test.ts'] = renderClientsTest(first, company, openSignUp)
    files['src/oauth-clients.test.ts'] = renderOAuthClientsTest(first)
    files['src/react/provider/auth-provider.test.tsx'] =
      renderAuthProviderTest(first)
    files['src/react/provider/use-session-phase.test.ts'] =
      renderSessionPhaseTest(first)
    files['src/react/session/auth.client.test.ts'] = renderAuthClientTest(first)
  }

  return company
    ? files
    : {
        ...files,
        ...withNativeClients(files, CUSTOMER_CLIENT),
      }
}
