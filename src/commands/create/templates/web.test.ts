import { describe, expect, it } from 'vitest'

import { DEFAULT_FEATURES, featuresOf } from '../questions/features.js'
import {
  generateWebFiles,
  type WebTemplateContext,
  webTemplateGroups,
} from './web.js'

function generate(
  kind: WebTemplateContext['kind'],
  locales: WebTemplateContext['locales'] = [
    'en',
    'pt-br',
  ],
  audience?: string,
) {
  const name = audience ?? (kind === 'auth' ? 'auth' : 'console')

  return generateWebFiles({
    apiBaseUrl: 'http://localhost:3000',
    audience: name,
    baseLocale: locales[0] ?? 'en',
    dependencies: {},
    devDependencies: {},
    domains: [],
    features: DEFAULT_FEATURES,
    kind,
    locales,
    name,
    project: 'acme',
    scope: '@acme',
  })
}

/**
 * Text a person reads, written straight into JSX: a capitalized word between
 * tags. Identifiers and expressions are not text; `{t('…')}` is how copy gets
 * on a screen.
 */
function visibleLiterals(source: string): string[] {
  return [
    ...source.matchAll(/(?<!=)>\s*([A-Z][a-z][^<{}]*?)\s*</gu),
  ].map((match) => match[1] ?? '')
}

describe('the screens', () => {
  /** TXT-6: every word a person reads comes from the dictionary. */
  it.each([
    'auth',
    'console',
    'backoffice',
  ] as const)('write no visible text of their own in the %s app', (name) => {
    const files = generate(
      name === 'auth' ? 'auth' : 'audience',
      undefined,
      name,
    )
    const found = Object.entries(files)
      .filter(([path]) => {
        const isComponentSource = /^src\/.+\.tsx$/u.test(path)

        if (!isComponentSource) {
          return false
        }

        const isTest = /\.test\.tsx$/u.test(path)

        return !isTest
      })
      .flatMap(([path, source]) =>
        visibleLiterals(source).map((text) => `${path}: ${text}`),
      )

    expect(found).toEqual([])
  })

  it('reads the sign-in copy from the iam namespace', () => {
    const signIn =
      generate('auth')[
        'src/features/sign-in/components/user-sign-in-form/user-sign-in-form.tsx'
      ] ?? ''

    expect(signIn).toContain("useTranslations('iam.signIn')")
    expect(signIn).not.toContain('Sign in to')
  })
})

describe("the stage's /config.json (one build for every stage)", () => {
  it.each([
    'auth',
    'audience',
  ] as const)(
    'a %s app compiles no address in: the Vite server answers /config.json from .env, in the shape the infra writes',
    (kind) => {
      const files = generate(kind)
      const vite = files['vite.config.ts'] ?? ''

      expect(vite).not.toContain('envPrefix')
      expect(vite).toContain(
        'import {\n  renderSiteConfig,\n  SITE_CONFIG_FILE,',
      )
      // Only the sign-in app shows a button per provider.
      expect(
        vite.includes('socialProviders: socialProvidersOf(environment),'),
      ).toBe(kind === 'auth')
      expect(vite).toContain('configurePreviewServer: serve')
      expect(vite).toContain('configureServer: serve')
      expect(vite).toContain('const apiBaseUrl = environment.API_URL')
      expect(vite).toMatch(
        /plugins: \[[\s\S]*siteConfig\(\),\s+brandTitle\('[A-Z][a-z]+'\),\s+brandBackdrop\(\),/u,
      )
      expect(files['.env']).toContain('API_URL=http://localhost:3000')
      expect(files['.env']).not.toContain('VITE_')
      expect(
        files['.env.example']?.includes('# GOOGLE_CLIENT_ID=REPLACE'),
      ).toBe(kind === 'auth')
      expect(files['.env.example']).not.toContain('FACEBOOK_APP_SECRET')

      for (const [path, source] of Object.entries(files)) {
        const isSource = /^src\/.*\.tsx?$/u.test(path)

        if (isSource) {
          expect(source, path).not.toMatch(/import\.meta\.env\.(?!DEV\b)/u)
        }
      }
    },
  )
})

describe('the providers', () => {
  it("reads the stage's /config.json, configures the SDK and auth clients once from it, then loads the messages before the first render", () => {
    const main = generate('audience')['src/main.tsx'] ?? ''

    expect(main).toContain(
      "import { idempotentFetch, loadSiteConfig } from '@acme/web-ui/client'",
    )
    expect(main).toContain(
      "import { configureAuthClient, endSession, renewSession } from '@acme/oauth-clients/react'",
    )
    // Neither read queues behind the other, and no browser is asked for a top-level await.
    expect(main).toMatch(
      /const \[site, messages\] = await Promise\.all\(\[\s+loadSiteConfig\(\),\s+catalog\.loadMessages\(locale\),\s+\]\)/u,
    )
    expect(main).toContain('async function start() {')
    expect(main).not.toMatch(/^(?:const .+ = )?await /mu)
    expect(main).toMatch(
      /configureAuthClient\(\{\s+apiBaseUrl: site\.apiBaseUrl,\s+\}\)/u,
    )
    expect(main).not.toContain('import.meta.env')
    expect(main).toContain(
      "import { configureClient } from '@turystack/react-query-sdk/runtime'",
    )
    expect(main).toContain(
      "import { initialLocale, LocaleProvider } from '@turystack/react-i18n'",
    )
    expect(main).toMatch(
      /configureClient\(\{\s+baseURL: site\.apiBaseUrl,\s+fetch: idempotentFetch,\s+locale: \(\) => document\.documentElement\.lang,\s+session: \{\s+onEnded: endSession,\s+renew: \(\) => renewSession\('\w+'\),\s+\},\s+\}\)/u,
    )
    expect(main.indexOf('loadSiteConfig()')).toBeLessThan(
      main.indexOf('configureClient('),
    )
    expect(main).toContain('const locale = initialLocale(catalog)')
    expect(main.indexOf('configureClient(')).toBeLessThan(
      main.indexOf('createRoot('),
    )
    expect(main).not.toContain('openapi-sdk')
  })

  it.each([
    'auth',
    'audience',
  ] as const)(
    'feeds the %s TuryProvider the component messages and the formatting locale',
    (kind) => {
      const root =
        generate(kind)['src/layouts/root-layout/root-layout.tsx'] ?? ''

      expect(root).toContain('const componentMessages = useComponentMessages()')
      expect(root).toContain(
        '      format={format}\n      messages={componentMessages}\n',
      )
      expect(root).toContain('locale: localeTags[locale]')
    },
  )

  it.each([
    'auth',
    'audience',
  ] as const)(
    'hands the %s TuryProvider the web theme’s component defaults',
    (kind) => {
      const root =
        generate(kind)['src/layouts/root-layout/root-layout.tsx'] ?? ''

      expect(root).toContain(
        "import themeDefaults from '@acme/theme/web/defaults'",
      )
      expect(root).toContain(
        '      defaultColorScheme="system"\n      defaults={themeDefaults}\n',
      )
    },
  )

  it.each([
    'auth',
    'audience',
  ] as const)(
    'builds the query cache of the %s app from the SDK’s runtime',
    (kind) => {
      const files = generate(kind)
      const root = files['src/layouts/root-layout/root-layout.tsx'] ?? ''

      expect(root).toContain(
        "import { createQueryClient, useContentLocaleRefresh } from '@turystack/react-query-sdk/runtime'",
      )
      expect(root).toContain('const queryClient = createQueryClient()')
    },
  )

  it.each([
    'auth',
    'audience',
  ] as const)(
    'reads the content the API translates again when the %s app switches language',
    (kind) => {
      const root =
        generate(kind)['src/layouts/root-layout/root-layout.tsx'] ?? ''

      expect(root).toContain(
        "useContentLocaleRefresh } from '@turystack/react-query-sdk/runtime'",
      )
      expect(root).toContain(
        '  useContentLocaleRefresh(queryClient, localeTags[locale])\n',
      )
    },
  )

  it.each([
    'auth',
    'audience',
  ] as const)('reads the %s denial codes from the libraries', (kind) => {
    const root = generate(kind)['src/layouts/root-layout/root-layout.tsx'] ?? ''

    expect(root).toMatch(
      /useDataOutcomeConfig\(\{\s+denialCodes: IAM_DENIAL_CODES,\s+(?:notFoundCodes: NOT_FOUND_CODES,\s+)?\}\)/u,
    )
    expect(root.includes('notFoundCodes: NOT_FOUND_CODES,')).toBe(
      kind !== 'auth',
    )
  })

  /** Item 17: a language that failed to load keeps the current one, without a word. */
  it.each([
    'auth',
    'audience',
  ] as const)(
    'says nothing in the %s shell when a language failed to load',
    (kind) => {
      const files = generate(kind)
      const root = files['src/layouts/root-layout/root-layout.tsx'] ?? ''

      expect(root).not.toMatch(/\{\s*failed\s*\}|<Alert/u)
      expect(files['src/layouts/root-layout/root-layout.test.tsx']).toContain(
        "it('keeps the screen, without a word, when a language failed to load'",
      )
    },
  )

  it('follows the profile once signed in, when there is more than one language', () => {
    const provider =
      'src/features/account/components/user-profile-provider/user-profile-provider.tsx'

    expect(generate('audience')[provider]).toContain(
      'useUserProfileLocale(profile?.user.locale)',
    )
    expect(
      generate('audience', [
        'en',
      ])[provider],
    ).not.toContain('useUserProfileLocale')
  })

  it('starts the document in the base locale', () => {
    expect(
      generate('auth', [
        'pt-br',
        'en',
      ])['index.html'],
    ).toContain('<html lang="pt-BR">')
  })
})

describe('the API client (item 21)', () => {
  it.each([
    'auth',
    'audience',
  ] as const)(
    'is the library’s in the %s app, with no src/api of its own',
    (kind) => {
      const files = generate(kind)

      expect(
        Object.keys(files).filter((path) => path.startsWith('src/api/')),
      ).toEqual([])
      // Reporting is the shared package's: one place for every app.
      expect(
        Object.keys(files).filter((path) => path.startsWith('src/telemetry/')),
      ).toEqual([])
    },
  )

  /** Item 26: the app reads and writes the account; the pieces only render it. */
  it('reads and writes the account through the audience’s own SDK, in features/account', () => {
    const files = generate('audience')
    const update =
      files[
        'src/features/account/hooks/use-user-profile-update/use-user-profile-update.ts'
      ] ?? ''

    expect(update).toContain('useUpdateProfile({')
    expect(update).toContain(
      'queryClient.setQueryData(getProfile.key(), profile)',
    )
    expect(
      files[
        'src/features/account/hooks/use-user-security/use-user-security.ts'
      ],
    ).toContain('listSessions')
    expect(
      files['src/support/web-ui-register/web-ui-register.types.ts'],
    ).toContain(
      "declare module '@acme/web-ui' {\n  interface Register {\n    profile: Profile\n    session: Session",
    )
    expect(
      Object.keys(files).filter((path) => path.includes('user-account-api')),
    ).toEqual([])
  })

  it('gives an audience added later the account without security', () => {
    const files = generate('audience', undefined, 'partner')

    expect(
      files[
        'src/features/account/hooks/use-user-profile-update/use-user-profile-update.ts'
      ],
    ).toContain('useUpdateProfile({')
    expect(
      files[
        'src/features/account/hooks/use-user-security/use-user-security.ts'
      ],
    ).toBeUndefined()
    expect(files['src/layouts/app-layout/app-layout.tsx']).not.toContain(
      'useUserSecurity',
    )
    expect(
      files['src/support/web-ui-register/web-ui-register.types.ts'],
    ).not.toContain('session:')
  })
})

describe('a session the API stopped accepting (PRM-3)', () => {
  /**
   * The client finds the session over on any request, renews it once and
   * asks again. What it could not renew, `endSession` hands to
   * `AuthProvider`, which goes to sign-in: no screen meets the 401.
   */
  it('is renewed, or ended, by the client of a product app', () => {
    const files = generate('audience', undefined, 'partner')
    const root = files['src/layouts/root-layout/root-layout.tsx'] ?? ''

    expect(files['src/main.tsx']).toContain("renewSession('partner')")
    expect(root).toContain(
      "import { AuthProvider } from '@acme/oauth-clients/react'",
    )
    expect(root.indexOf('<AuthProvider')).toBeLessThan(
      root.indexOf('<UserProfileProvider>'),
    )
    expect(root.indexOf('<QueryClientProvider')).toBeLessThan(
      root.indexOf('<UserProfileProvider>'),
    )
  })

  /**
   * PRM-1: every Protected of a product app reads what the session holds
   * from the profile — unknown, never denied, while it loads.
   */
  it('hands the profile permissions to every Protected below the session', () => {
    const root =
      generate('audience')['src/layouts/root-layout/root-layout.tsx'] ?? ''

    // The app's provider reads its own profile and hands the permissions to
    // the permissions provider of @acme/web-ui.
    expect(root).toContain('<UserProfileProvider>')
    expect(root).not.toContain('ProtectedProvider')

    const provider =
      generate('audience')[
        'src/features/account/components/user-profile-provider/user-profile-provider.tsx'
      ] ?? ''

    expect(provider).toContain('loading={loading}')
    expect(provider).toContain('permissions={profile?.permissions ?? []}')
  })

  it('wraps the screens of a single-locale app too', () => {
    const root =
      generate('audience', [
        'en',
      ])['src/layouts/root-layout/root-layout.tsx'] ?? ''

    expect(root).toMatch(
      /<UserProfileProvider>\s*\{children\}\s*<\/UserProfileProvider>/u,
    )
  })

  /**
   * The zone a person picked is the one their dates are shown in, in every
   * product app; the sign-in app has no profile to read it from.
   */
  it('shows dates in the profile zone in a product app, and not in sign-in', () => {
    expect(
      generate('audience')[
        'src/features/account/components/user-profile-provider/user-profile-provider.tsx'
      ],
    ).toContain('useUserProfileTimeZone(profile?.user.time_zone)')
    expect(
      generate('auth')['src/layouts/root-layout/root-layout.tsx'],
    ).not.toContain('UserProfileProvider')
  })

  it('has nothing to end in the sign-in app, which holds no session', () => {
    const files = generate('auth')

    expect(files['src/main.tsx']).not.toContain('session:')
    expect(files['vitest.setup.ts']).not.toContain('SessionContext')
  })

  /**
   * The harness is @turystack/frontend-config's and knows no project: the
   * app hands it the open session, and what a write makes stale, as the
   * wrapper of every spec (TST-8).
   */
  it('runs every product spec under a session, over the real client', () => {
    const setup = generate('audience')['vitest.setup.ts'] ?? ''

    expect(setup).toContain("} from '@turystack/react-testing'")
    expect(setup).toContain('wrapper: TestSession,')
    expect(setup).toContain('denialCodes: IAM_DENIAL_CODES,')
    expect(setup).toContain('connectInvalidation(queryClient)')
    expect(setup).toContain('fetch: answeringFetch,')
    expect(setup).not.toContain('vi.mock(')
  })

  /**
   * Without globals, Testing Library leaves each case's DOM behind; the
   * preset's setup file cleans up after every test, so no spec does it again
   * (TST-L1).
   */
  it('leaves unmounting every case to the preset', () => {
    for (const kind of [
      'auth',
      'audience',
    ] as const) {
      for (const [path, source] of Object.entries(generate(kind))) {
        const isTest = /\.test\.tsx?$/u.test(path)

        if (isTest) {
          expect(source, path).not.toContain('cleanup')
        }
      }
    }
  })
})

/**
 * A frontend compiles against the contract (ARC-CTR-1, ARC-CTR-9): one door to
 * the network, and no second declaration of what crosses it.
 */
describe('the SDK is the only door', () => {
  const sources = (files: Record<string, string>) =>
    Object.entries(files).filter(([path]) => {
      const isSource = /^src\/.+\.tsx?$/u.test(path)

      if (!isSource) {
        return false
      }

      const isTest = /\.test\.tsx?$/u.test(path)

      return !isTest
    })

  it.each([
    'auth',
    'audience',
  ] as const)(
    '%s: nothing calls fetch — the transport is the SDK’s client',
    (kind) => {
      const direct = sources(generate(kind))
        .filter(([, source]) => /(?<!\.)\bfetch\(/u.test(source))
        .map(([path]) => path)

      expect(direct).toEqual([])
    },
  )

  it.each([
    'auth',
    'audience',
  ] as const)('%s: imports no domain, and not the contract', (kind) => {
    const imported = sources(generate(kind))
      .filter(([, source]) => /from '@acme\/(?:iam|contract)'/u.test(source))
      .map(([path]) => path)

    expect(imported).toEqual([])
  })

  it('reads the contract from a file, with no server and no env', () => {
    const files = generate('audience', undefined, 'partner')

    expect(files['react-query-sdk.config.ts']).toContain(
      "input: '../api/openapi/partner.json',",
    )
    expect(files['react-query-sdk.config.ts']).not.toContain('process.env')
    expect(files['.env']).not.toContain('OPENAPI_URL')
  })

  it('writes the file first when one app regenerates alone', () => {
    const { scripts } = JSON.parse(
      generate('auth')['package.json'] ?? '{}',
    ) as {
      scripts: Record<string, string>
    }

    expect(scripts['api:generate']).toBe(
      'pnpm --filter @acme/api run openapi && react-query-sdk generate',
    )
    expect(scripts['sdk:generate']).toBe('react-query-sdk generate')
  })
})

describe('routes and module resolution', () => {
  /**
   * Roadmap 31, item 10: nothing under \`src/routes/\` is a test — a page is
   * proved by its E2E, at the route's path under \`e2e/\`.
   */
  it.each([
    'auth',
    'audience',
  ] as const)(
    '%s: keeps every test out of the route tree, a page proved by its E2E',
    (kind) => {
      const files = Object.keys(generate(kind))

      expect(
        files.filter((file) => /^src\/routes\/.*\.test\.tsx?$/u.test(file)),
      ).toEqual([])
      expect(
        files.filter((file) => /^e2e\/.+\.e2e\.test\.ts$/u.test(file)).length,
      ).toBeGreaterThan(0)
    },
  )

  /**
   * One `@` alias for the whole app sent a workspace package's own `@/` into
   * the app's src the moment the package was read from source.
   */
  it('resolves `@/` per tsconfig, not with one alias for everything', () => {
    const files = generate('audience')

    expect(files['vite.config.ts']).toContain('tsconfigPaths: true')
    expect(files['vite.config.ts']).not.toContain('alias')
    expect(files['vitest.config.ts']).not.toContain('alias')
  })
})

/**
 * ARC-DEL-1, as \`gate:thin-route\` reads it: a route reads the router and
 * renders components. A hook that is not the router's, an intrinsic element or
 * a \`try\` is a screen that moved into the route.
 */
describe('every generated route is thin', () => {
  const ROUTER_HOOKS = new Set([
    'useLocation',
    'useMatch',
    'useNavigate',
    'useParams',
    'useRouter',
    'useRouterState',
    'useSearch',
  ])

  it.each([
    [
      'auth',
      [
        'en',
      ],
    ],
    [
      'auth',
      [
        'en',
        'pt-br',
      ],
    ],
    [
      'audience',
      [
        'en',
      ],
    ],
    [
      'audience',
      [
        'en',
        'pt-br',
      ],
    ],
  ] as const)('%s app, locales %j', (kind, locales) => {
    const routes = Object.entries(
      generate(kind, [
        ...locales,
      ]),
    ).filter(([file]) => /^src\/routes\/.+\.tsx$/u.test(file))
    const found = routes.flatMap(([file, source]) => {
      const code = source
        .replace(/\/\*[\s\S]*?\*\//gu, '')
        .replace(/\/\/[^\n]*/gu, '')
        .replace(/(['"`])(?:\\.|(?!\1)[^\\\n])*\1/gu, "''")
      const hooks = [
        ...code.matchAll(/(?<![\w.$])(use[A-Z]\w*)\s*(?:<[^>]*>)?\s*\(/gu),
      ]
        .map((match) => match[1] ?? '')
        .filter((hook) => !ROUTER_HOOKS.has(hook))
      const tags = [
        ...code.matchAll(/(?<![\w.$])<([a-z][a-z0-9]*)(?=[\s/>])/gu),
      ].map((match) => `<${match[1]}>`)
      const hasTry = /(?<![\w.$])try\s*\{/u.test(code)
      const tries = hasTry
        ? [
            'try',
          ]
        : []

      return [
        ...hooks,
        ...tags,
        ...tries,
      ].map((what) => `${file}: ${what}`)
    })

    expect(routes.length).toBeGreaterThan(0)
    expect(found).toEqual([])
  })
})

describe('the test harness (TST-8)', () => {
  it.each([
    'auth',
    'audience',
  ] as const)(
    'is the shared package’s, configured once for the %s app',
    (kind) => {
      const files = generate(kind)

      expect(files['vitest.setup.ts']).toContain('configureTestHarness')
      expect(
        Object.keys(files).filter((path) =>
          /^src\/support\/test\/(?:render(?:\.types)?|session)\.tsx?$/u.test(
            path,
          ),
        ),
      ).toEqual([])

      for (const [path, source] of Object.entries(files)) {
        const isComponentTest = /\.test\.tsx$/u.test(path)

        if (!isComponentTest) {
          continue
        }

        expect(source, path).not.toMatch(
          /<(IntlProvider|LocaleProvider|QueryClientProvider|DataOutcomeContext)\b/u,
        )
        expect(source, path).not.toContain('function wrapper')
      }
    },
  )

  /** TST-3: the environment and the slate between cases, set once. */
  it("reads the stage's /config.json and sets the clean slate once, in the setup and the config", () => {
    for (const kind of [
      'auth',
      'audience',
    ] as const) {
      const files = generate(kind)
      const config = files['vitest.config.ts'] ?? ''

      expect(config).not.toContain('VITE_')
      expect(config).toContain("'./vitest.setup.ts'")
      expect(files['vitest.setup.ts']).toContain('await loadSiteConfig()')
      expect(files['vitest.setup.ts']).toContain(
        "console: 'http://console.acme.localhost:1356'",
      )
      expect(files['vitest.setup.ts']).toContain('expect.extend(matchers)')
      expect(files['vitest.setup.ts']).toContain('toast.dismiss()')

      for (const option of [
        'mockReset: true',
        'restoreMocks: true',
        'unstubEnvs: true',
        'unstubGlobals: true',
      ]) {
        expect(config, option).toContain(option)
      }

      for (const [path, source] of Object.entries(files)) {
        const isTest = /\.test\.tsx?$/u.test(path)

        if (isTest) {
          expect(source, path).not.toMatch(
            /stubEnv\('(?:VITE_API_BASE_URL|CONSOLE_ORIGIN)'|unstubAll|restoreAllMocks|afterEach/u,
          )
        }
      }
    }
  })
})

describe('the bundle budgets (PRF-4)', () => {
  it.each([
    'auth',
    'audience',
  ] as const)(
    'holds the %s app to a first load and a page ceiling, in its own build',
    (kind) => {
      const files = generate(kind)
      const budget =
        /webBuild\(\{\s+budget: \{\s+firstLoad: (\d+),\s+page: (\d+),\s+\},/u.exec(
          files['vite.config.ts'] ?? '',
        )

      expect(Number(budget?.[1])).toBeGreaterThan(0)
      expect(Number(budget?.[2])).toBeGreaterThan(Number(budget?.[1]))
      expect(files['.size-limit.json']).toBeUndefined()
      expect(files['package.json']).not.toContain('size-limit')
    },
  )
})

describe('the first paint', () => {
  it.each([
    'auth',
    'audience',
  ] as const)(
    'takes the backdrop of the %s app from the brand, in both schemes',
    (kind) => {
      const files = generate(kind)

      expect(files['vite.config.ts']).toContain('function brandBackdrop()')
      expect(files['index.html']).not.toMatch(/theme-color|#[0-9a-f]{6}/iu)
    },
  )
})

describe('the coverage rung (per-file floor)', () => {
  /**
   * The coverage scope is \`@turystack/config\`'s — the business scope the
   * gate reads too — so the app restates none of it: no duplicate exclude
   * of the harness or the routes (roadmap 31, item 10).
   */
  it.each([
    'auth',
    'audience',
  ] as const)(
    'leaves the %s app coverage scope to the preset, with no exclude of its own',
    (kind) => {
      const config = generate(kind)['vitest.config.ts'] ?? ''

      expect(config).toContain('export default web({')
      expect(config).not.toContain('mergeConfig')
      expect(config).not.toContain('coverage')
    },
  )

  it.each([
    'auth',
    'audience',
  ] as const)(
    'proves every file of the %s app that decides something',
    (kind) => {
      const files = generate(kind, [
        'en',
        'pt-br',
      ])

      for (const source of [
        'src/layouts/root-layout/root-layout.tsx',
        ...(kind === 'auth'
          ? [
              'src/layouts/auth-layout/auth-layout.tsx',
            ]
          : [
              'src/layouts/app-layout/app-layout.tsx',
            ]),
      ]) {
        const spec = source.replace(/\.(tsx?)$/u, '.test.$1')

        expect(files[spec], spec).toBeDefined()
      }
    },
  )

  /** ERR-7: the unexpected branch of sign-in is proved, not only the refusal. */
  it('proves a failure nobody expected at sign-in is reported and toasted', () => {
    const test =
      generate('auth')[
        'src/features/sign-in/components/user-sign-in-form/user-sign-in-form.test.tsx'
      ] ?? ''

    expect(test).toContain("apiFailure(503, 'SERVICE_UNAVAILABLE'")
    expect(test).toContain('toast.error')
  })
})

describe('the round-4 guarantees', () => {
  /** ARC-DEL-1: the route references the decision; the decision is tested. */
  it('reads the sign-in search in a tested support module the route only references', () => {
    const files = generate('auth')

    expect(files['src/routes/_auth.tsx']).toContain(
      'validateSearch: readSignInSearch,',
    )
    expect(files['src/routes/_auth.tsx']).not.toContain('typeof search')
    expect(
      files['src/support/sign-in-search/sign-in-search.test.ts'],
    ).toBeDefined()
  })

  it.each([
    'auth',
    'audience',
  ] as const)(
    'empties browser storage before every case of the %s app',
    (kind) => {
      expect(generate(kind)['vitest.setup.ts']).toMatch(
        /beforeEach\(\(\) => \{\s*localStorage\.clear\(\)\s*sessionStorage\.clear\(\)/u,
      )
    },
  )
})

/**
 * The IAM management screens each app is born with: the sign-in app's flows,
 * every product audience's own security, and the areas its contract carries.
 * An audience added later has none of them — its contract has none.
 */
describe('the management screens an app is born with', () => {
  function paths(files: Record<string, string>, prefix: string) {
    return Object.keys(files).filter((path) => path.startsWith(prefix))
  }

  it('gives the sign-in app the reset, the invitation and the organization choice', () => {
    const files = generate('auth')

    expect(files['src/routes/_auth/forgot-password.tsx']).toBeDefined()
    expect(files['src/routes/_auth/invitation.tsx']).toBeDefined()
    expect(files['src/routes/_auth/organization.tsx']).toBeDefined()
    // A sign-in that ended goes back to the application that asked for it.
    expect(files['.env']).toContain(
      'CONSOLE_ORIGIN=http://console.acme.localhost:1356',
    )
    expect(files['.env']).toContain(
      'BACKOFFICE_ORIGIN=http://backoffice.acme.localhost:1356',
    )
    expect(files['src/routes/_auth/index.tsx']).toContain(
      'invitationOfSearch(search)',
    )
  })

  it('gives the console its settings, its switcher and the person’s security', () => {
    const files = generate('audience')

    expect(
      paths(files, 'src/routes/_app/settings/')
        .filter((path) => !path.includes('/-'))
        .sort(),
    ).toEqual([
      'src/routes/_app/settings/members.tsx',
      'src/routes/_app/settings/roles.tsx',
    ])
    // Roadmap 33 items 7 and 24: the switcher above the menu only switches; the organization and its workspaces are managed in the account's settings.
    expect(files['src/layouts/app-layout/app-layout.tsx']).toContain(
      'switcher={switcherShown ? <OrganizationSwitcher /> : undefined}',
    )
    expect(files['src/layouts/app-layout/app-layout.tsx']).toContain(
      'management={organizationManagement}',
    )
    // The person's own security is the shared package's, wired by the app.
    expect(files['src/layouts/app-layout/app-layout.tsx']).toContain(
      'security={security}',
    )
    expect(files['.env']).not.toContain('CONSOLE_ORIGIN')
  })

  it('gives the backoffice the platform’s organizations, its team and its customers', () => {
    const files = generate('audience', undefined, 'backoffice')

    expect(files['src/routes/_app/organizations/index.tsx']).toBeDefined()
    expect(
      files['src/routes/_app/organizations/$organizationId.tsx'],
    ).toBeDefined()
    expect(files['src/routes/_app/team/index.tsx']).toBeDefined()
    expect(files['src/routes/_app/team/$userId.tsx']).toBeDefined()
    expect(files['src/routes/_app/customers/index.tsx']).toBeDefined()
    expect(files['src/routes/_app/customers/$userId.tsx']).toBeDefined()
    expect(files['src/routes/_app/people/index.tsx']).toBeUndefined()
    expect(paths(files, 'src/routes/_app/settings/')).toEqual([])
    expect(files['src/layouts/app-layout/app-layout.tsx']).not.toContain(
      'scope=',
    )
    expect(paths(files, 'src/features/platform/')).not.toHaveLength(0)
  })

  it('gives an audience added later no management screen', () => {
    const files = generate('audience', undefined, 'checkout')

    // The person's own account and the empty home are every product app's; nothing else is.
    expect(
      paths(files, 'src/features/').filter(
        (path) =>
          !path.startsWith('src/features/account/') &&
          !path.startsWith('src/features/home/'),
      ),
    ).toEqual([
      'src/features/.gitkeep',
    ])
    expect(
      paths(files, 'src/features/account/hooks/use-user-security/'),
    ).toEqual([])
  })

  it('writes every template with this project’s tokens, none left over', () => {
    for (const files of [
      generate('auth'),
      generate('audience'),
      generate('audience', undefined, 'backoffice'),
    ]) {
      for (const [path, contents] of Object.entries(files)) {
        expect(contents, path).not.toMatch(/__(?:SCOPE|AUDIENCE|BASE_LOCALE)/u)
      }
    }
  })

  it('lists list routes with the query-dsl codec (LST-1)', () => {
    const files = generate('audience')

    for (const [route, shape] of [
      [
        'src/routes/_app/settings/members.tsx',
        'memberListQuery',
      ],
      [
        'src/routes/_app/settings/members.tsx',
        'invitationListQuery',
      ],
      [
        'src/routes/_app/settings/roles.tsx',
        'roleListQuery',
      ],
    ]) {
      expect(files[route], route).toMatch(
        new RegExp(`fromSearchParameters\\(\\s*${shape},`, 'u'),
      )
    }

    expect(files['src/router.tsx']).toContain('parseSearchWith(String)')
  })
})

describe('webTemplateGroups', () => {
  it.each([
    [
      'auth',
      'auth',
      [
        'auth',
      ],
    ],
    [
      'audience',
      'console',
      [
        'console',
        'history',
        'history-console',
        'notification',
      ],
    ],
    [
      'audience',
      'backoffice',
      [
        'backoffice',
        'history',
        'history-organizations',
        'notification',
      ],
    ],
    [
      'audience',
      'checkout',
      [],
    ],
  ] as const)('%s %s → %j', (kind, audience, groups) => {
    expect(webTemplateGroups(kind, audience)).toEqual(groups)
    expect(webTemplateGroups(kind, audience, DEFAULT_FEATURES)).toEqual(groups)
  })

  it('writes a backoffice of its own where there is no company', () => {
    const people = featuresOf({
      tenancy: 'users',
    })

    expect(webTemplateGroups('audience', 'backoffice', people)).toEqual([
      'backoffice-users',
      'history',
      'notification',
    ])
    expect(webTemplateGroups('auth', 'auth', people)).toEqual([
      'auth',
    ])
  })

  it('writes no history nor notices in a project that keeps none', () => {
    const features = featuresOf({
      audit: 'no',
      channels: [],
      email_code: 'none',
      invite_channels: [
        'link',
      ],
    })

    expect(webTemplateGroups('audience', 'console', features)).toEqual([
      'console',
    ])
    expect(webTemplateGroups('audience', 'backoffice', features)).toEqual([
      'backoffice',
    ])
  })
})
