import { describe, expect, it } from 'vitest'

import { DEFAULT_FEATURES, featuresOf } from '../questions/features.js'
import { generateOAuthClientsFiles } from './oauth-clients.js'

function generate() {
  return generateOAuthClientsFiles({
    baseLocale: 'en',
    clients: [
      {
        callbackPath: '/callback',
        name: 'console',
        organizationKind: 'customer',
        signInLayout: 'split',
      },
    ],
    dependencies: {},
    devDependencies: {},
    features: DEFAULT_FEATURES,
    locales: [
      'en',
    ],
    scope: '@acme',
  })
}

/**
 * `shouldRetry` and `retryDelay` read `retryAfterMilliseconds` off the error by name, so
 * a 429 on a renewal waits as long as the API said only if the field is
 * there. The behaviour is proved by the generated `auth.client.test.ts`.
 */
describe('AuthError', () => {
  it('carries the wait the API asked for', () => {
    const client =
      generateOAuthClientsFiles({
        baseLocale: 'en',
        clients: [],
        dependencies: {},
        devDependencies: {},
        features: DEFAULT_FEATURES,
        locales: [
          'en',
        ],
        scope: '@acme',
      })['src/react/session/auth.client.ts'] ?? ''

    expect(client).toContain(
      'readonly retryAfterMilliseconds: number | undefined',
    )
    expect(client).toContain(
      "readRetryAfter(response.headers.get('retry-after'))",
    )
  })
})

describe('the client of the end user’s app', () => {
  const registryOf = (features: typeof DEFAULT_FEATURES) =>
    Object.values(
      generateOAuthClientsFiles({
        baseLocale: 'en',
        clients: [
          {
            callbackPath: '/callback',
            name: 'backoffice',
            organizationKind: 'platform',
            signInLayout: 'centered',
          },
        ],
        dependencies: {},
        devDependencies: {},
        features,
        locales: [
          'en',
        ],
        scope: '@acme',
      }),
    ).join('\n')

  it('is native where there is no company: it signs in on its own screens, with no address to come back to', () => {
    const registry = registryOf(
      featuresOf({
        tenancy: 'users',
      }),
    )

    expect(registry).toMatch(
      /customer: \{\s+platform: 'native',\s+roleAudience: 'customer',/u,
    )
    expect(registry).not.toMatch(/CUSTOMER_ORIGIN|customer\.acme\.localhost/u)
  })

  it('is not registered beside the console', () => {
    expect(registryOf(DEFAULT_FEATURES)).not.toMatch(/^ {2}customer: \{/mu)
  })
})

describe('the session a product app holds', () => {
  it('can be ended by the app when the API stops accepting it', () => {
    const context = generate()['src/react/provider/session-context.ts'] ?? ''

    expect(context).toContain('  expire: () => void\n')
  })

  /**
   * Ending it is the same path as a load with no session: forget the local
   * record and go to sign-in. It asks the API nothing: the session it would
   * ask about is already gone. Signing out on purpose is the audience's own
   * route (`<audience>/session:sign-out`), called by the app, not this package.
   */
  it('ends by forgetting the record and signing in again, with no request', () => {
    const files = generate()
    const provider = files['src/react/provider/auth-provider.tsx'] ?? ''
    const control = files['src/react/session/session-control.ts'] ?? ''

    expect(control).toMatch(
      /export function endSession\(\): void \{\s+clearSession\(\)\s+tell\(null\)\s+\}/u,
    )
    expect(control).not.toContain('requestSignOut')
    expect(provider).toContain('expire: endSession,')
    expect(files['src/react/provider/use-session-phase.ts']).toContain(
      'watchSession(',
    )
  })
})

describe('the package in development', () => {
  /**
   * A web app's dev server and its tests read the source, so `pnpm dev` works
   * on a clone nobody built. Conditions match in the order written: one after
   * `default` would never be reached.
   */
  it('exports the source under `development`, before `default`', () => {
    const manifest = JSON.parse(generate()['package.json'] ?? '{}') as {
      exports: Record<string, Record<string, string>>
    }

    expect(Object.entries(manifest.exports['.'] ?? {})).toEqual([
      [
        'types',
        './dist/index.d.ts',
      ],
      [
        'development',
        './src/index.ts',
      ],
      [
        'import',
        './dist/index.js',
      ],
      [
        'default',
        './dist/index.js',
      ],
    ])
    expect(Object.keys(manifest.exports['./react'] ?? {})).toEqual([
      'types',
      'development',
      'import',
      'default',
    ])
    expect(manifest.exports['./react']?.development).toBe(
      './src/react/index.tsx',
    )
    expect(generate()['src/react/index.tsx']).toBeDefined()
  })
})

describe('the auth endpoints', () => {
  /** API-1: the transport of the auth calls is named as a client. */
  it('live in the client the provider imports', () => {
    const files = generate()

    expect(files['src/react/session/auth.client.ts']).toBeDefined()
    expect(files['src/react/session/auth-client.ts']).toBeUndefined()
    expect(files['src/react/provider/auth-provider.tsx']).toContain(
      "} from '@/react/session/auth.client.js'",
    )
  })

  /** ERR-9: a refused exchange keeps the code the API answered with. */
  it('throw the refusal the API sent, never a sentence of their own', () => {
    const client = generate()['src/react/session/auth.client.ts'] ?? ''

    expect(client).toContain('throw await readAuthError(response)')
    expect(client).toContain("field(body, 'code')")
    expect(client).not.toContain('Could not complete sign-in.')
  })
})

describe('the package tests itself', () => {
  /** The root `test` and `test:coverage` rungs run every package that has them. */
  it('runs Vitest in jsdom, with the auth client pointed at the API once', () => {
    const files = generate()
    const manifest = JSON.parse(files['package.json'] ?? '{}') as {
      scripts: Record<string, string>
    }

    expect(manifest.scripts.test).toBe('vitest run')
    expect(manifest.scripts['test:coverage']).toBe('vitest run --coverage')
    expect(files['vitest.config.ts']).toContain(
      "import { web } from '@turystack/frontend-config/vitest'",
    )
    expect(files['vitest.config.ts']).not.toContain('VITE_')
    expect(files['vitest.setup.ts']).toContain(
      "configureAuthClient({\n  apiBaseUrl: 'http://localhost:3000',\n})",
    )
    // A config file lives at the package's root (no \`src/test\`).
    expect(files['vitest.config.ts']).toContain("'./vitest.setup.ts'")
    expect(files['vitest.setup.ts']).toContain('localStorage.clear()')
    expect(
      Object.keys(files).some((path) => path.startsWith('src/test/')),
    ).toBe(false)
  })

  it('keeps the tests and their setup out of the build', () => {
    const build = JSON.parse(generate()['tsconfig.build.json'] ?? '{}') as {
      compilerOptions: {
        rootDir: string
      }
      exclude: string[]
      include: string[]
    }

    expect(build.exclude).toEqual(
      expect.arrayContaining([
        '**/*.test.ts',
        '**/*.test.tsx',
      ]),
    )
    // The setup sits at the root, outside what the build compiles.
    expect(build.compilerOptions.rootDir).toBe('./src')
    expect(build.include).toEqual([
      'src/**/*.ts',
      'src/**/*.tsx',
    ])
  })

  it('ends a session the API stopped accepting, for every app that mounts it', () => {
    const files = generate()
    const react = files['src/react/index.tsx'] ?? ''

    expect(react).toContain('isSessionEnded')
    expect(react).toContain('endSession')
    expect(react).toContain('renewSession')
    expect(react).toContain('SessionContext, useSession')
    expect(files['src/react/session-ended/session-ended.ts']).toContain(
      "'access.unauthorized'",
    )
    expect(files['src/react/session-ended/session-ended.test.ts']).toBeDefined()
    expect(
      Object.keys(files).filter((path) => path.includes('session-control')),
    ).toHaveLength(2)

    const manifest = JSON.parse(files['package.json'] ?? '{}') as {
      peerDependencies: Record<string, string>
    }

    expect(Object.keys(manifest.peerDependencies)).toEqual([
      'react',
    ])
  })

  it('names a wait in full, as the retry policy of the SDK reads it', () => {
    const files = generate()
    const client = files['src/react/session/auth.client.ts'] ?? ''

    expect(client).not.toMatch(/\bretryAfterMs\b|\bTIMEOUT_MS\b/u)
    expect(files['src/react/session/auth.client.constants.ts']).toContain(
      'export const TIMEOUT_MILLISECONDS = 10_000',
    )
  })

  /** ARC-TST-1: the seam's colocated spec proves it with the network replaced. */
  it('proves every file that decides something, the auth seam with the network replaced', () => {
    const files = generate()

    for (const source of [
      'src/oauth-clients.ts',
      'src/react/provider/auth-provider.tsx',
      'src/react/provider/session-context.ts',
      'src/react/provider/use-session-phase.ts',
      'src/react/session/auth.client.ts',
      'src/react/session/pkce.ts',
      'src/react/session/session.ts',
    ]) {
      const spec = source.replace(/\.(tsx?)$/u, '.test.$1')

      expect(files[spec], spec).toBeDefined()
    }

    const seam = files['src/react/session/auth.client.test.ts'] ?? ''

    expect(seam).toContain("vi.stubGlobal('fetch'")
    expect(seam).toContain('rejects.toBeInstanceOf(AuthError)')
    expect(seam).toContain('expect(init.signal).toBeInstanceOf(AbortSignal)')
  })

  /** TST-13: a catalogue of constants and a one-line lookup decide nothing. */
  it('keeps the registry a constant, its types beside it, and proves the lookup', () => {
    const files = generate()

    expect(files['src/clients.constants.ts']).toContain(
      'export const CLIENTS = {',
    )
    expect(files['src/clients.types.ts']).toContain(
      "export type SignInLayout = 'centered' | 'split'",
    )
    expect(files['src/clients.test.ts']).toContain("describe('getClient'")
  })

  /** TST-16: every test waits on an effect, never for a time. */
  it('waits on what each test proves, never for a time', () => {
    const files = generate()
    const tests = Object.keys(files).filter((path) =>
      /\.test\.tsx?$/u.test(path),
    )

    expect(tests.length).toBeGreaterThan(0)

    for (const path of tests) {
      expect(files[path], path).not.toMatch(
        /(?<![\w$])(?:[\w$]+\s*\.\s*)?(?:setTimeout|sleep|delay|waitForTimeout)\s*\(/u,
      )
    }
  })
})

describe('a renewal that gets no answer', () => {
  /** It is not a refusal: the session stays, and the rejection is handled. */
  it('keeps the session instead of signing the person out', () => {
    const files = generate()
    const provider = files['src/react/provider/use-session-phase.ts'] ?? ''
    const renewal = provider.slice(
      provider.indexOf('void renewSession(client)'),
      provider.indexOf('}, delay)'),
    )

    expect(renewal).toContain('}, keepSession)')
    expect(renewal).not.toContain('.catch(')
    expect(files['src/react/provider/auth-provider.test.tsx']).toContain(
      "it('keeps the session when the renewal gets no answer'",
    )
  })
})

describe('what ends a session', () => {
  /**
   * Only the API's refusal of the refresh — no cookie (\`oauth.invalid_grant\`)
   * or a token it will not accept (\`access.unauthorized\`) — ends it. A 5xx
   * or a 429 rejects, and the provider keeps the session.
   */
  it('reads a refusal of the renewal by its code, and rejects anything else', () => {
    const client = generate()['src/react/session/auth.client.ts'] ?? ''

    expect(client).toContain("'access.unauthorized',")
    expect(client).toContain("'oauth.invalid_grant',")
    expect(client).toContain("REFUSED_RENEWAL.has(error.code ?? '')")
    expect(client).not.toContain(
      'response.ok ? ((await response.json()) as Session) : null',
    )
  })

  it('offers no sign-out of its own: each audience signs out on its route', () => {
    const files = generate()
    const provider = files['src/react/provider/auth-provider.tsx'] ?? ''
    const client = files['src/react/session/auth.client.ts'] ?? ''
    const context = files['src/react/provider/session-context.ts'] ?? ''

    expect(provider).not.toContain('signOut')
    expect(client).not.toContain('sign-out')
    expect(context).not.toContain('signOut')
  })
})
