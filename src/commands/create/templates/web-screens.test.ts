import { describe, expect, it } from 'vitest'

import { PRODUCT_APPS } from '../create-workspace.js'
import { DEFAULT_FEATURES, featuresOf } from '../questions/features.js'
import type { AppPeople } from '../questions/types.js'
import { generateOAuthClientsFiles } from './oauth-clients.js'
import { generateWebFiles, type WebTemplateContext } from './web.js'
import { generateAudienceScreens, railOf } from './web-screens.js'

// The password, a provider and a code: every screen the sign-in app may have.
const WAYS_IN = featuresOf({
  sign_in: [
    'password',
    'google',
    'email_code',
  ],
})

function generate(
  kind: WebTemplateContext['kind'],
  locales: WebTemplateContext['locales'] = [
    'en',
    'pt-br',
  ],
  name = kind === 'auth' ? 'auth' : 'console',
) {
  return generateWebFiles({
    apiBaseUrl: 'http://localhost:3000',
    audience: name,
    baseLocale: locales[0] ?? 'en',
    dependencies: {},
    devDependencies: {},
    domains: [],
    features: WAYS_IN,
    kind,
    locales,
    name,
    project: 'acme',
    scope: '@acme',
  })
}

/** Every generated source file that is not a test, a barrel or a fixture. */
function sources(files: Record<string, string>, prefix: string) {
  return Object.entries(files).filter(([path]) => {
    const underPrefix = path.startsWith(prefix)

    if (!underPrefix) {
      return false
    }

    const isComponentFile = /\.tsx$/u.test(path)

    if (!isComponentFile) {
      return false
    }

    const isTest = path.endsWith('.test.tsx')

    return !isTest
  })
}

/** Text a person reads, written straight into JSX instead of through `t()`. */
function visibleLiterals(source: string): string[] {
  return [
    ...source.matchAll(/>\s*([A-Z][a-z][^<{}]*?)\s*</gu),
  ].map((match) => match[1] ?? '')
}

const AUTH_SCREENS = [
  'src/ui/auth-heading/auth-heading',
  'src/features/sign-in/components/user-sign-in-form/user-sign-in-form',
  'src/features/sign-up/components/user-sign-up-form/user-sign-up-form',
  'src/features/code-sign-in/components/user-code-sign-in-form/user-code-sign-in-form',
  'src/layouts/auth-layout/auth-layout',
] as const

const AUDIENCE_SCREENS = [
  'src/layouts/app-layout/app-layout',
  'src/features/home/components/home-overview/home-overview',
] as const

describe('the product application shell', () => {
  /**
   * The frame is the shell of \`packages/web-ui\`; the app's layout composes
   * it with its own rail, what its session acts for and its account, and the
   * route hands it the router's \`navigate\`.
   */
  it('composes the shell of packages/web-ui with its rail, its scope and its account', () => {
    const files = generate('audience')
    const layout = files['src/layouts/app-layout/app-layout.tsx'] ?? ''
    const route = files['src/routes/_app.tsx'] ?? ''

    expect(layout).toContain(
      "import { ApplicationShell, UserAccountWithLanguage, usePathnameChange } from '@acme/web-ui'",
    )
    expect(layout).toContain('<ApplicationShell')
    expect(layout).toContain('<UserAccountWithLanguage')
    expect(layout).toContain('onUpdateProfile={updateProfile}')
    // A role taken away is read on the next page, never only on a reload.
    expect(layout).toContain(
      'usePathnameChange(pathname, () => {\n    void queryClient.prefetchQuery(getProfile.query())',
    )
    expect(layout).toContain(
      'switcher={switcherShown ? <OrganizationSwitcher /> : undefined}',
    )
    expect(layout).toContain('management={organizationManagement}')
    expect(layout).not.toContain('brand=')
    expect(layout).toContain('organization={account.profile?.organization}')
    expect(layout).toContain("label: t('nav.organizationGroup'),")
    expect(layout).not.toContain('<Sidebar')
    expect(route).toContain('onNavigate={navigate}')
    expect(route).not.toContain('UserAccount')
    expect(route).not.toContain('ScopeSwitcher')
  })

  it('wears the account as the avatar of the header in every app, the backoffice included', () => {
    for (const files of [
      generate('audience'),
      generate('audience', undefined, 'backoffice'),
    ]) {
      expect(files['src/layouts/app-layout/app-layout.tsx']).not.toContain(
        'accountPlacement',
      )
      expect(files['src/layouts/app-layout/app-layout.tsx']).not.toContain(
        'trigger',
      )
    }
  })

  it('leaves the language switch to the shell of packages/web-ui', () => {
    for (const locales of [
      [
        'en',
      ],
      [
        'en',
        'pt-br',
      ],
    ] as const) {
      const files = generate('audience', locales)

      expect(files['src/layouts/app-layout/app-layout.tsx']).not.toContain(
        'LocaleSwitcher',
      )
      expect(files['src/layouts/app-layout/app-layout.test.tsx']).not.toContain(
        'messages.app.locale',
      )
    }
  })

  /** Item 15: the layout's props live in the types file, as the shell's alias. */
  it("keeps the layout's contract in its types file", () => {
    const files = generate('audience')

    expect(files['src/layouts/app-layout/app-layout.types.ts']).toContain(
      'export type AppLayoutProps = ApplicationShellNavigation<',
    )
    expect(files['src/layouts/app-layout/app-layout.tsx']).not.toMatch(
      /^(?:export )?type \w+Props\b/mu,
    )
  })

  it('heads every rail with the company the session acts for — the backoffice with the brand — and gives the console its switcher', () => {
    const layout = (name: string) =>
      generate('audience', undefined, name)[
        'src/layouts/app-layout/app-layout.tsx'
      ] ?? ''

    for (const name of [
      'console',
      'partner',
    ]) {
      expect(layout(name), name).toContain(
        'organization={account.profile?.organization}',
      )
    }

    // Roadmap 33 item 47: the platform's team sees the brand, never "Platform".
    expect(layout('backoffice')).not.toContain('organization=')

    expect(layout('console')).toContain(
      'switcher={switcherShown ? <OrganizationSwitcher /> : undefined}',
    )
    expect(layout('console')).toContain('management={organizationManagement}')

    for (const name of [
      'console',
      'partner',
      'backoffice',
    ]) {
      expect(layout(name), name).not.toContain('brand=')
    }

    expect(layout('partner')).not.toContain('switcher=')
    expect(layout('partner')).not.toContain('management=')
    expect(layout('backoffice')).not.toContain('switcher=')
    expect(layout('backoffice')).not.toContain('management=')
  })

  it('heads an added app of the platform’s team with the brand, as the backoffice', () => {
    const screens = (people: AppPeople) =>
      generateAudienceScreens({
        audience: 'helpdesk',
        baseLocale: 'en',
        features: DEFAULT_FEATURES,
        locales: [
          'en',
        ],
        people,
        scope: '@acme',
      })
    const layout = 'src/layouts/app-layout/app-layout.tsx'
    const test = 'src/layouts/app-layout/app-layout.test.tsx'

    expect(screens('platform')[layout]).not.toContain('organization=')
    expect(screens('platform')[test]).toContain(
      'heads the rail with the brand, never the organization',
    )
    expect(screens('team')[layout]).toContain('organization=')
  })

  /**
   * What is left in each app is its own. A file of fewer than three lines —
   * a barrel, a one-line alias — is a reference, not a decision.
   */
  it('leaves no two apps the same layout file', () => {
    const apps = [
      ...PRODUCT_APPS.map((app) => app.name),
      'partner',
    ]

    for (const file of [
      'src/layouts/app-layout/app-layout.tsx',
      'src/layouts/app-layout/app-layout.test.tsx',
      'src/layouts/app-layout/app-layout.types.ts',
    ]) {
      const written = apps.map(
        (name) => generate('audience', undefined, name)[file] ?? '',
      )
      const substantial = written.filter(
        (source) =>
          source.split('\n').filter((line) => line.trim() !== '').length >= 3,
      )

      expect(new Set(substantial).size, file).toBe(substantial.length)
    }
  })

  /**
   * Roadmap 31, item 20: there is no profile page — the account menu opens
   * the person's settings in a modal over the page, each section fed this
   * audience's reads and writes; the home is empty.
   */
  it('opens the account in a modal from the shell, and keeps no profile page', () => {
    const files = generate('audience')
    const layout = files['src/layouts/app-layout/app-layout.tsx'] ?? ''

    expect(files['src/routes/_app/profile.tsx']).toBeUndefined()
    expect(layout).toContain('<UserAccountWithLanguage')
    expect(layout).toContain('onUpdateProfile={updateProfile}')
    expect(layout).toContain('security={security}')
    expect(layout).toContain("readsSessions: accountSection === 'sessions',")
    expect(layout).toContain('onShownSectionChange={setAccountSection}')
    expect(
      Object.keys(files).filter((path) =>
        path.startsWith('src/features/account/components/user-account/'),
      ),
    ).toEqual([])
    expect(
      files['src/features/account/hooks/use-user-account/use-user-account.ts'],
    ).toMatch(/useKeptDataOutcome<[\s\S]*query: useGetProfile\(\),/u)

    for (const path of Object.keys(files)) {
      expect(path).not.toMatch(
        /^src\/(?:api\/|features\/(?:profile|security|locale)\/|i18n\/use-profile|support\/user-account-api)/u,
      )
    }
  })

  it('composes the empty home in its route, welcoming the person through its own SDK', () => {
    const files = generate('audience')
    const route = files['src/routes/_app/index.tsx'] ?? ''

    expect(route).toContain('<HomeOverview />')
    expect(route).not.toMatch(/\buse(?!Search|Params|Navigate)[A-Z]\w*\(/u)
    expect(
      files['src/features/home/components/home-overview/home-overview.tsx'],
    ).toContain('query: useGetProfile(),')
  })

  it('leaves the security sections out where the audience has no security', () => {
    const layout =
      generate('audience', undefined, 'partner')[
        'src/layouts/app-layout/app-layout.tsx'
      ] ?? ''

    expect(layout).not.toContain('useUserSecurity')
    expect(layout).not.toContain('security=')
    expect(layout).not.toContain('onShownSectionChange')
  })

  it('takes the language into the account only where there is more than one', () => {
    const single =
      generate('audience', [
        'en',
      ])['src/layouts/app-layout/app-layout.tsx'] ?? ''

    expect(single).toContain('<UserAccount\n')
    expect(single).not.toContain('UserAccountWithLanguage')
    expect(single).not.toContain('locale={account.locale}')
    expect(
      generate('audience')['src/layouts/app-layout/app-layout.tsx'],
    ).toContain('locale={account.locale}')
  })

  it('signs out through its own SDK, at its own audience', () => {
    const files = generate('audience', undefined, 'partner')
    const signOut =
      files[
        'src/features/account/hooks/use-user-sign-out/use-user-sign-out.ts'
      ] ?? ''

    expect(signOut).toContain('useSignOut()')
    expect(signOut).toContain('isSessionEnded(error)')
    // Reporting is the package's own, not an account call.
    expect(signOut).not.toContain('reportError')
  })

  it('types its profile fixture by its own SDK, so no two apps share it', () => {
    expect(
      generate('audience')['src/support/test/fixtures/profile.ts'],
    ).toContain("from '@/~sdk/types/profile'")
    expect(
      generate('audience', undefined, 'partner')[
        'src/support/test/fixtures/profile.ts'
      ],
    ).toContain("from '@/~sdk/types/profile'")
  })
})

describe('every new screen', () => {
  it.each([
    [
      'auth',
      AUTH_SCREENS,
    ],
    [
      'audience',
      AUDIENCE_SCREENS,
    ],
  ] as const)('ships a test beside it in the %s app', (kind, screens) => {
    const files = generate(kind)

    for (const screen of screens) {
      expect(files[`${screen}.tsx`], screen).toBeDefined()
      expect(files[`${screen}.test.tsx`], screen).toBeDefined()
    }
  })

  it.each([
    'auth',
    'audience',
  ] as const)(
    'is react-ui all the way down in the %s app: no raw HTML, no class, no copy of its own',
    (kind) => {
      const screens = [
        ...sources(generate(kind), 'src/features/'),
        ...sources(generate(kind), 'src/layouts/'),
        ...sources(generate(kind), 'src/ui/'),
      ]

      expect(screens.length).toBeGreaterThan(4)

      for (const [path, source] of screens) {
        expect(source, path).not.toMatch(
          /className=|style=|<(div|span|p|main|section|header|nav|a|button|h[1-6]|input|form|label)\b/u,
        )
        expect(visibleLiterals(source), path).toEqual([])
      }
    },
  )
})

describe('the client registry', () => {
  it('frames the console beside the brand panel and the backoffice as one card', () => {
    expect(
      Object.fromEntries(
        PRODUCT_APPS.map((app) => [
          app.name,
          app.signInLayout,
        ]),
      ),
    ).toEqual({
      backoffice: 'centered',
      console: 'split',
    })
  })

  it('writes the layout of each client into the registry both sides read', () => {
    const clients =
      generateOAuthClientsFiles({
        baseLocale: 'en',
        clients: PRODUCT_APPS.map((app) => ({
          callbackPath: '/callback',
          name: app.name,
          organizationKind: app.organizationKind,
          signInLayout: app.signInLayout,
        })),
        dependencies: {},
        devDependencies: {},
        features: DEFAULT_FEATURES,
        locales: [
          'en',
        ],
        scope: '@acme',
      })['src/clients.constants.ts'] ?? ''

    expect(clients).toContain("signInLayout: 'split',")
    expect(clients).toContain("signInLayout: 'centered',")
    expect(clients).not.toContain('SignUpKind')
    expect(clients).toContain(`  backoffice: {
    callbackPath: '/callback',
    organizationKind: 'platform',
    scopes: [],
    signInLayout: 'centered',
  },`)
  })
})

/**
 * The rail of each audience: the home, and the areas its contract carries.
 * What each page asks for is in the app's own list of pages.
 */
describe('railOf', () => {
  it('gives the console the organization’s settings', () => {
    const [home, settings] = railOf('console')

    expect(home?.pages.map((page) => page.to)).toEqual([
      '/',
    ])
    expect(settings?.pages.map((page) => page.to)).toEqual([
      '/settings/members',
      '/settings/roles',
      '/history',
    ])
  })

  it('gives the backoffice the people, the team and the roles where there is no company', () => {
    const people = featuresOf({
      tenancy: 'users',
    })
    const [, management] = railOf('backoffice', people)

    expect(management?.pages.map((page) => page.to)).toEqual([
      '/users',
      '/team',
      '/roles',
      '/history',
    ])
  })

  it('leaves the history out of every app when the project keeps none', () => {
    for (const tenancy of [
      'organizations',
      'users',
    ] as const) {
      const features = featuresOf({
        audit: 'no',
        tenancy,
      })

      for (const audience of [
        'backoffice',
        'console',
      ]) {
        expect(
          railOf(audience, features)
            .flatMap((section) => section.pages)
            .map((page) => page.to),
        ).not.toContain('/history')
      }
    }
  })

  it('gives the backoffice the platform, and any other audience the home alone', () => {
    expect(
      railOf('backoffice')
        .flatMap((section) => section.pages)
        .map((page) => page.to),
    ).toEqual([
      '/',
      '/organizations',
      '/team',
      '/customers',
      '/history',
    ])
    expect(
      railOf('partner')
        .flatMap((section) => section.pages)
        .map((page) => page.to),
    ).toEqual([
      '/',
    ])
  })

  it('hands the shell the list of each page, which offers it to who holds one of its permissions', () => {
    const files = generateAudienceScreens({
      audience: 'console',
      baseLocale: 'en',
      features: DEFAULT_FEATURES,
      locales: [
        'en',
      ],
      scope: '@acme',
    })

    expect(files['src/layouts/app-layout/app-layout.tsx']).toContain(
      "permissions: PAGE_PERMISSIONS['/settings/members'],",
    )
    expect(files['src/layouts/app-layout/app-layout.tsx']).toContain(
      'pagePermissions={PAGE_PERMISSIONS}',
    )
    expect(files['src/layouts/app-layout/app-layout.types.ts']).toContain(
      "'/settings/members'",
    )
  })
})
