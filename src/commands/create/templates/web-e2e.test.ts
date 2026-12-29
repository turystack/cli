import { stripTypeScriptTypes } from 'node:module'

import { describe, expect, it } from 'vitest'

import { DEFAULT_FEATURES, featuresOf } from '../questions/features.js'
import type { AppPeople } from '../questions/types.js'
import { generateWebFiles } from './web.js'
import {
  generateWebE2eFiles,
  WEB_E2E_RESULTS,
  WEB_E2E_SCRIPTS,
} from './web-e2e.js'

const PEOPLE = featuresOf({
  tenancy: 'users',
})

function suite(
  audience: string,
  kind: 'audience' | 'auth' = 'audience',
  features = DEFAULT_FEATURES,
) {
  return generateWebE2eFiles({
    audience,
    baseLocale: 'en',
    features,
    kind,
    scope: '@acme',
  })
}

function addedSuite(
  audience: string,
  people: AppPeople,
  features = DEFAULT_FEATURES,
) {
  return generateWebE2eFiles({
    audience,
    baseLocale: 'en',
    features,
    kind: 'audience',
    locales: [
      'en',
      'pt-br',
    ],
    people,
    scope: '@acme',
  })
}

const specs = (files: Record<string, string>) =>
  Object.keys(files)
    .filter((path) => path.endsWith('.e2e.test.ts'))
    .sort()

describe("a web app's E2E suite: one suite, two targets", () => {
  it('runs every case locally, the @smoke cases and every case on a stage, as the three projects of one config', () => {
    expect(WEB_E2E_SCRIPTS).toEqual({
      'test:e2e': 'playwright test --project=local',
      'test:e2e:full': 'playwright test --project=stage-full',
      'test:e2e:smoke': 'playwright test --project=local-smoke',
      'test:e2e:ui': 'playwright test --project=local --ui',
      'test:smoke': 'playwright test --project=stage-smoke',
    })

    const config = suite('console')['playwright.config.ts'] ?? ''

    expect(config).toContain(
      "import { playwrightE2eConfig } from '@turystack/react-testing/e2e/config'",
    )
    expect(config).toContain("app: 'console',")
    expect(config).toContain("'../../.env',")
    expect(config).toContain("locale: 'en-US',")
    expect(config).toContain('CONSOLE_ORIGIN')
    // The local target: the API's own local target, and the sites it opens.
    expect(config).toContain(
      "    api: {\n      folder: '../api',\n      script: 'e2e:serve',\n    },",
    )
    expect(config).toContain(
      "    sites: {\n      auth: '../auth',\n      console: '.',\n    },",
    )
    expect(config).not.toContain('localTargetOnly')
    expect(suite('auth', 'auth')['playwright.config.ts']).toContain(
      "    sites: {\n      auth: '.',\n      console: '../console',\n    },",
    )
    expect(suite('auth', 'auth')['playwright.config.ts']).toContain(
      'AUTH_APP_URL',
    )
  })

  it("runs the operator's flow on every target, the test audience handing the run its operator", () => {
    const people = suite('backoffice')['e2e/customers/index.e2e.test.ts'] ?? ''

    expect(suite('backoffice')['playwright.config.ts']).not.toContain(
      'localTargetOnly',
    )
    expect(people).toContain(
      "await signInOperator(page, {\n        label: 'operator-customers',\n        run,\n      })",
    )
    expect(people).not.toMatch(/operators\.local\.test|randomUUID|email:/u)
  })

  it('lets a nested index suite search its own tenant, its label being the path under e2e/', () => {
    const people = suite('backoffice')['e2e/customers/index.e2e.test.ts'] ?? ''
    const organizations =
      suite('backoffice')['e2e/organizations/index.e2e.test.ts'] ?? ''

    expect(people).toContain('.fill(tenant.email)')
    expect(organizations).toContain(
      '/organizations/$' + '{tenant.organization_id}',
    )
    expect(organizations).not.toContain('operator.organizationId')
  })

  it('signs in with what the oauth-clients package owns, never another app', () => {
    for (const [path, source] of Object.entries({
      ...suite('auth', 'auth'),
      ...suite('backoffice'),
      ...suite('console'),
      ...suite('partner'),
    })) {
      expect(source, path).not.toMatch(/['"](?:\.\.\/)+(?:\.\.\/)?auth\//u)
      expect(source, path).not.toContain('e2e.sign-in')
    }

    expect(suite('console')['e2e/settings/members.e2e.test.ts']).toContain(
      "import { signIn } from '@acme/oauth-clients/e2e'",
    )
  })

  it("gives each page route its file, at the route's path; the technical routes none", () => {
    expect(specs(suite('auth', 'auth'))).toEqual([
      'e2e/forgot-password.e2e.test.ts',
      'e2e/index.e2e.test.ts',
      'e2e/invitation.e2e.test.ts',
      'e2e/organization.e2e.test.ts',
      'e2e/sign-up.e2e.test.ts',
      'e2e/social-callback.e2e.test.ts',
    ])
    // A page of a way in goes with it.
    expect(
      specs(
        suite(
          'auth',
          'auth',
          featuresOf({
            sign_in: [
              'email_code',
            ],
          }),
        ),
      ),
    ).toEqual([
      'e2e/index.e2e.test.ts',
      'e2e/invitation.e2e.test.ts',
      'e2e/organization.e2e.test.ts',
      'e2e/sign-up.e2e.test.ts',
    ])
    expect(specs(suite('console'))).toEqual([
      'e2e/history.e2e.test.ts',
      'e2e/index.e2e.test.ts',
      'e2e/notifications.e2e.test.ts',
      'e2e/settings/members.e2e.test.ts',
      'e2e/settings/roles.e2e.test.ts',
    ])
    expect(specs(suite('backoffice'))).toEqual([
      'e2e/customers/$userId.e2e.test.ts',
      'e2e/customers/index.e2e.test.ts',
      'e2e/history.e2e.test.ts',
      'e2e/index.e2e.test.ts',
      'e2e/notifications.e2e.test.ts',
      'e2e/organizations/$organizationId.e2e.test.ts',
      'e2e/organizations/index.e2e.test.ts',
      'e2e/team/$userId.e2e.test.ts',
      'e2e/team/index.e2e.test.ts',
    ])
    // An audience `add audience` creates has its home alone.
    expect(specs(suite('partner'))).toEqual([
      'e2e/index.e2e.test.ts',
    ])
  })

  it('mirrors every page route of the generated app, and nothing else', () => {
    for (const [name, kind, features] of [
      [
        'auth',
        'auth',
        DEFAULT_FEATURES,
      ],
      [
        'console',
        'audience',
        DEFAULT_FEATURES,
      ],
      [
        'backoffice',
        'audience',
        DEFAULT_FEATURES,
      ],
      [
        'auth',
        'auth',
        PEOPLE,
      ],
      [
        'backoffice',
        'audience',
        PEOPLE,
      ],
    ] as const) {
      const files = generateWebFiles({
        apiBaseUrl: 'http://localhost:3000',
        audience: name,
        baseLocale: 'en',
        dependencies: {},
        devDependencies: {},
        domains: [],
        features,
        kind,
        locales: [
          'en',
        ],
        name,
        project: 'acme',
        scope: '@acme',
      })
      const pages = Object.keys(files)
        .filter(
          (path) => path.startsWith('src/routes/') && path.endsWith('.tsx'),
        )
        .map((path) => path.slice('src/routes/'.length, -'.tsx'.length))
        .filter((route) => {
          const base = route.split('/').at(-1) ?? ''
          const technical = base.startsWith('_') || base === 'callback'

          return !technical
        })
        .map((route) =>
          route
            .split('/')
            .filter((segment) => !segment.startsWith('_'))
            .join('/'),
        )
        .map((route) => `e2e/${route}.e2e.test.ts`)
        .sort()

      expect(specs(files), name).toEqual(pages)
    }
  })

  it('signs the backoffice in with no word of a company, where there is none', () => {
    for (const files of [
      suite('auth', 'auth', PEOPLE),
      suite('backoffice', 'audience', PEOPLE),
    ]) {
      for (const [path, source] of Object.entries(files)) {
        expect(source, path).not.toMatch(/organi[sz]ation|\bconsole\b/iu)
      }
    }
  })

  it('reaches the account the way a person does: the header’s avatar, in every app', () => {
    for (const name of [
      'console',
      'backoffice',
    ]) {
      expect(suite(name)['e2e/support/account.ts'], name).toContain(
        "page.getByRole('banner').getByRole('button').last()",
      )
      expect(suite(name)['e2e/index.e2e.test.ts'], name).toContain(
        "await openAccountSettings(page, 'sessions')",
      )
    }
  })

  it('proves the sessions as a list read page by page: one signed out from its options, then every other', () => {
    const consoleSuite = suite('console')['e2e/index.e2e.test.ts'] ?? ''
    const backoffice = suite('backoffice')['e2e/index.e2e.test.ts'] ?? ''
    const sessionsCases = consoleSuite.slice(
      consoleSuite.indexOf('sees the session in use as this device'),
      consoleSuite.indexOf('signs out from the account menu'),
    )

    for (const source of [
      sessionsCases,
      backoffice,
    ]) {
      expect(source).toContain("getByRole('list', {")
      expect(source).toContain('name: iam.security.sessions.list,')
      expect(source).not.toMatch(/getByRole\('row'/u)
    }

    expect(sessionsCases).toContain(
      "'signs one other session out from its options, after the confirmation',",
    )
    expect(sessionsCases).toContain('name: iam.security.sessions.end,')
    expect(sessionsCases).toContain(
      'await expect(signInHeading(elsewhere, brand.name)).toBeVisible()',
    )
    expect(sessionsCases).toContain(
      "await expect(sessions.getByRole('listitem')).toHaveCount(1)",
    )
    expect(sessionsCases).toContain(
      'await expect(signOutOthers).toHaveAccessibleDescription(\n        iam.security.sessions.alone,',
    )
  })

  it('tags the critical case of each app @smoke, so a stage smoke runs at least one', () => {
    for (const app of [
      suite('auth', 'auth'),
      suite('backoffice'),
      suite('console'),
      suite('partner'),
    ]) {
      const smokes = Object.values(app).filter((source) =>
        source.includes("tag: '@smoke'"),
      )

      expect(smokes.length).toBeGreaterThan(0)
    }

    expect(
      suite('backoffice')['e2e/organizations/index.e2e.test.ts'],
    ).not.toContain('@smoke')
  })

  it("reads every name from the app's messages", () => {
    const multilingual = generateWebE2eFiles({
      audience: 'console',
      baseLocale: 'pt-br',
      kind: 'audience',
      scope: '@acme',
    })

    expect(multilingual['e2e/index.e2e.test.ts']).toContain(
      "import messages from '@/i18n/pt-br/index'",
    )
    expect(multilingual['playwright.config.ts']).toContain("locale: 'pt-BR',")

    for (const [path, source] of Object.entries({
      ...suite('auth', 'auth'),
      ...suite('backoffice'),
      ...suite('console'),
    })) {
      expect(source, path).not.toMatch(/getByTestId|data-testid/u)
    }
  })

  // Roadmap 33 item 27: the account menu's appearance and language, proved in a browser.
  it('switches the appearance from the account menu in every product app, and the language where there are several', () => {
    for (const audience of [
      'console',
      'backoffice',
    ]) {
      const single = suite(audience)['e2e/index.e2e.test.ts'] ?? ''
      const several =
        generateWebE2eFiles({
          audience,
          baseLocale: 'en',
          kind: 'audience',
          locales: [
            'en',
            'pt-br',
          ],
          scope: '@acme',
        })['e2e/index.e2e.test.ts'] ?? ''

      for (const source of [
        single,
        several,
      ]) {
        expect(source, audience).toContain(
          'name: components.colorSchemeSwitcher.dark,',
        )
        // Dark at once, and still dark after the reload.
        expect(
          source.split(
            "await expect(page.locator('html')).toHaveClass(/\\bdark\\b/u)",
          ).length - 1,
          audience,
        ).toBe(2)
      }

      expect(single, audience).not.toContain('anotherMessages')
      expect(several, audience).toContain(
        "import anotherMessages from '@/i18n/pt-br/index'",
      )
      expect(several, audience).toContain("name: 'Português (Brasil)',")
      // The shared tenant goes back to the base language before the next case.
      expect(several, audience).toMatch(
        /name: anotherMessages\.app\.locale\.label,\s*\}\)\s*\.click\(\)\s*await page\s*\.getByRole\('option', \{\s*exact: true,\s*name: 'English',/u,
      )
      // The language is no longer in the account menu: only in the preferences.
      expect(several, audience).toMatch(
        /getByRole\('menuitemradio', \{\s*name: 'Português \(Brasil\)',\s*\}\),\s*\)\.toHaveCount\(0\)/u,
      )
      expect(several, audience).toMatch(
        /page\.reload\(\)\s+await expect\(\s+page\.getByText\(anotherMessages\.iam\.home\.empty\.title\),/u,
      )
    }
  })

  // Item 17 (owner, 2026-12-01): the e-mail change proved in a browser, the code read from the run's mailbox.
  it('moves the account to a new e-mail in the console, with the code the run’s mailbox received', () => {
    const index = suite('console')['e2e/index.e2e.test.ts'] ?? ''
    const start = index.indexOf(
      "'moves the account to a new e-mail with the code the run’s mailbox received",
    )
    const end = index.indexOf('\n  test(', start)
    const test = index.slice(start, end)

    expect(start).toBeGreaterThan(-1)
    expect(test).toContain("tenant.email.replace('@', '-new@')")
    expect(test).toContain('name: iam.profile.email.title,')
    expect(test).toContain("await run.lastMessage(next, 'iam.code')")
    expect(test).toMatch(
      /name: app\.codeVerification\.code,\s*\}\)\s*\.fill\(String\(sent\?\.code/u,
    )
    // The shared code dialog (owner, 2026-12-02): six digits send themselves, the success is said in the dialog and Done closes it.
    expect(test).not.toContain('name: iam.profile.email.submit')
    expect(test).toMatch(
      /dialog\.getByText\(iam\.profile\.email\.saved, \{\s*exact: true,\s*\}\),\s*\)\.toBeVisible\(\)/u,
    )
    expect(test).toMatch(
      /name: app\.codeVerification\.done,\s*\}\)\s*\.click\(\)\s*await expect\(settings\.getByText\(next\)\)\.toBeVisible\(\)/u,
    )
    expect(test).toContain('tenant.email = next')
    expect(suite('partner')['e2e/index.e2e.test.ts']).not.toContain(
      'iam.profile.email.title',
    )
  })

  it('writes every spec as TypeScript that parses: a quote in a case name never breaks a file', () => {
    const broken: string[] = []

    // One app at a time: every app writes an e2e/index.e2e.test.ts of its own.
    for (const [app, files] of [
      [
        'auth',
        suite('auth', 'auth'),
      ],
      [
        'backoffice',
        suite('backoffice'),
      ],
      [
        'console',
        suite('console'),
      ],
      [
        'partner',
        suite('partner'),
      ],
      [
        'auth',
        suite('auth', 'auth', PEOPLE),
      ],
      [
        'backoffice',
        suite('backoffice', 'audience', PEOPLE),
      ],
    ] as const) {
      for (const [path, source] of Object.entries(files)) {
        if (!path.endsWith('.ts')) {
          continue
        }

        try {
          stripTypeScriptTypes(source)
        } catch (error) {
          broken.push(
            `apps/${app}/${path}: ${(error as Error).message.split('\n')[0]}`,
          )
        }
      }
    }

    expect(broken).toEqual([])
  })

  // IAM-26: a person outside the platform is refused at the sign-in, so the backoffice never draws a page for them.
  it('keeps a person outside the platform out of the backoffice at the sign-in', () => {
    const index = suite('backoffice')['e2e/index.e2e.test.ts'] ?? ''

    expect(index).toMatch(
      /await expect\(page\.getByRole\('alert'\)\)\.toHaveText\(\s*iam\.errors\.operator_required,/u,
    )
    expect(index).not.toContain('iam.profile.unavailable')
  })

  it('runs every case on every target, prd included, and skips none by hand', () => {
    // gate:no-bypass refuses a `test.skip(` in a project's source.
    for (const [path, source] of Object.entries({
      ...suite('auth', 'auth'),
      ...suite('backoffice'),
      ...suite('console'),
      ...suite('partner'),
    })) {
      expect(source, path).not.toMatch(/\btest\.skip\(|\bdescribe\.skip\(/u)
      expect(source, path).not.toContain('outsideProduction')
    }
  })

  it('is part of every app the generator writes: scripts, types, ignored report', () => {
    const app = generateWebFiles({
      apiBaseUrl: 'http://localhost:3000',
      audience: 'console',
      baseLocale: 'en',
      dependencies: {},
      devDependencies: {},
      domains: [],
      features: DEFAULT_FEATURES,
      kind: 'audience',
      locales: [
        'en',
      ],
      name: 'console',
      project: 'acme',
      scope: '@acme',
    })
    const manifest = JSON.parse(app['package.json'] ?? '{}')

    expect(manifest.scripts).toMatchObject(WEB_E2E_SCRIPTS)
    expect(JSON.parse(app['tsconfig.json'] ?? '{}').include).toEqual(
      expect.arrayContaining([
        'e2e',
        'playwright.config.ts',
      ]),
    )
    expect(app['.gitignore']).toContain(`${WEB_E2E_RESULTS}\n`)
    expect(app['e2e/index.e2e.test.ts']).toBeDefined()
  })
})

describe('the suite of an app added beside the ones create writes', () => {
  it.each([
    'team',
    'customer',
    'platform',
  ] as const)('reads no text only the console has, for %s', (people) => {
    const home = addedSuite('partner', people)['e2e/index.e2e.test.ts'] ?? ''

    expect(home).not.toContain('iam.organization')
    expect(suite('console')['e2e/index.e2e.test.ts']).toContain(
      'iam.organization.title',
    )
  })

  it.each([
    [
      'companies',
      DEFAULT_FEATURES,
    ],
    [
      'people alone',
      PEOPLE,
    ],
  ])(
    'signs an operator in to an app of the platform’s team, and keeps everyone else out, with %s',
    (_, features) => {
      const home =
        addedSuite('helpdesk', 'platform', features)['e2e/index.e2e.test.ts'] ??
        ''

      expect(home).toContain('await signInOperator(page, {')
      expect(home).toContain('iam.errors.operator_required')
      // The refusal is the one case that signs a tenant's own person in.
      expect(home.match(/signIn\(page, tenant\)/gu)).toHaveLength(1)
      expect(home.match(/tag: '@smoke'/gu)).toHaveLength(1)
      expect(() => stripTypeScriptTypes(home)).not.toThrow()
    },
  )

  it('keys a site whose name is not an identifier', () => {
    const config =
      addedSuite('partner-portal', 'team')['playwright.config.ts'] ?? ''

    expect(config).toContain("      'partner-portal': '.',\n")
    expect(() => stripTypeScriptTypes(config)).not.toThrow()
  })
})
