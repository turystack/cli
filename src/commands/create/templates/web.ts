import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { renderBiomeConfig } from '../../../workspace/biome.js'
import { originEnvName } from '../../../workspace/env-names.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import {
  LOCALE_TAGS,
  type SupportedLocale,
} from '../../../workspace/locales.js'
import { pascalCase, titleCase } from '../../../workspace/names.js'
import { devUrl, portlessScripts } from '../../../workspace/portless.js'
import type { Features } from '../questions/features.js'
import type { AppPeople } from '../questions/types.js'
import { hasHistory } from './audit-copy.js'
import { BRAND_MARK, BRAND_PUBLIC_DIRECTORY } from './brand.js'
import { generateWebI18nFiles } from './i18n.js'
import { hasNotices } from './notification-copy.js'
import {
  listed,
  signInWaysOf,
  socialEnvLines,
  socialProvidersOf,
} from './social-providers.js'
import { contactTokensOf, templateSources } from './template-sources.js'
import { renderManifest, renderWebTsconfig, sortedRecord } from './tsconfig.js'
import { generateAccountFeatureFiles } from './web-account.js'
import { generateAuthScreens } from './web-auth-screens.js'
import {
  generateWebE2eFiles,
  WEB_E2E_RESULTS,
  WEB_E2E_SCRIPTS,
} from './web-e2e.js'
import {
  generateAudienceScreens,
  hasCompany,
  isSecuredAudience,
} from './web-screens.js'
import { renderComponentTestSetup } from './web-ui.js'

// turystack-proof:pattern-data — this file emits an app as source text.

export type WebTemplateContext = {
  features: Features
  apiBaseUrl: string
  /** The API audience this app consumes — also its OAuth client id. */
  audience: string
  /** The base locale: the one every other locale's messages are checked against. */
  baseLocale: SupportedLocale
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  /** Domain packages besides `iam`; each gets a namespace in `src/i18n`. */
  domains: readonly string[]
  /**
   * `auth` is the sign-in application: it owns every auth screen in the
   * repository. `audience` is a product application, and holds none.
   */
  kind: 'audience' | 'auth'
  /** Every locale the app ships, the base first. */
  locales: readonly SupportedLocale[]
  name: string
  /** Who uses the app; for the audiences `create` writes, its name says it. */
  people?: AppPeople
  /**
   * Where `pnpm dev` serves it.
   *
   * It is part of the context rather than derived from the kind because two
   * product applications served on the same port is a collision the person
   * meets on their second `pnpm dev`, not on the first.
   */
  /** The repository's name — its hosts and its dev server's; the product is named by `packages/brand`. */
  project: string
  /** The npm scope this repository's own packages live under. */
  scope: string
}

export const CALLBACK_PATH = '/callback'

/** The product application a sign-in goes back to by default, and an invitation joins: the organization's own, or the team's. */
export function productAppOf(features: Features | undefined): string {
  return hasCompany(features) ? 'console' : 'backoffice'
}

/**
 * The IAM management screens ship as real source in `templates/web`, not as
 * text in this file: a few dozen components, their tests and their routes,
 * which read better — and diff better — as the files they become. Only the
 * tokens below change between projects and audiences.
 */
export const WEB_TEMPLATE_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../templates/web',
)

/** The folders of `templates/web` an app is born with, in the order they apply. */
export function webTemplateGroups(
  kind: 'audience' | 'auth',
  audience: string,
  features?: Features,
): string[] {
  if (kind === 'auth') {
    return [
      'auth',
    ]
  }

  const groups: Record<string, string> = hasCompany(features)
    ? {
        backoffice: 'backoffice',
        console: 'console',
      }
    : {
        backoffice: 'backoffice-users',
      }
  const group = groups[audience]
  const history = hasHistory(audience, features)
    ? [
        'history',
        // The product's history offers its organization's actions alone.
        ...(audience === 'console'
          ? [
              'history-console',
            ]
          : []),
        // The platform's tells the organizations apart, when there are any.
        ...(audience === 'backoffice' && hasCompany(features)
          ? [
              'history-organizations',
            ]
          : []),
      ]
    : []

  const notices = hasNotices(audience, features)
    ? [
        'notification',
      ]
    : []

  return group
    ? [
        group,
        ...history,
        ...notices,
      ]
    : []
}

/**
 * The screens that manage a team, written once in `backoffice-users`: where the
 * customers are organizations, the backoffice holds them over its own one.
 */
const TEAM_SCREENS = [
  'src/features/members/components/invitation-',
  'src/features/members/components/invitations-',
  'src/features/members/components/invite-',
  'src/features/members/components/member-',
  'src/features/members/support/',
  'src/features/roles/components/role-filter-chip/',
  'src/support/action-offer/',
  'src/support/every-row/',
  'src/support/test/fixtures/team.ts',
]

/** What the console manages its team with too: with two applications, each reads it from `packages/web-ui`. */
const SHARED_BY_TWO_APPS = [
  'features/members/components/invitation-status/invitation-status',
]

function teamScreensOf(
  tokens: Record<string, string>,
  features: WebTemplateContext['features'],
): GeneratedFiles {
  const sources = templateSources(
    join(WEB_TEMPLATE_DIRECTORY, 'backoffice-users'),
    tokens,
    features,
  )

  return Object.fromEntries(
    Object.entries(sources)
      .filter(
        ([path]) =>
          TEAM_SCREENS.some((screen) => path.startsWith(screen)) &&
          !SHARED_BY_TWO_APPS.some((shared) =>
            path.startsWith(`src/${shared}`),
          ),
      )
      .map(([path, source]) => [
        path,
        SHARED_BY_TWO_APPS.reduce(
          (code, shared) =>
            code.replaceAll(`'@/${shared}'`, `'${tokens.__SCOPE__}/web-ui'`),
          source,
        ),
      ]),
  )
}

/** What a member of the team is in the API's contract: a membership of the platform, or the role a person holds. */
function memberTokensOf(
  features: Features | undefined,
): Record<string, string> {
  return hasCompany(features)
    ? {
        __MEMBER_IDENTIFIER__: 'membership_id',
        __MEMBER_NOT_FOUND__: 'membership_not_found',
        __MEMBER_PREFIX__: 'mbr_',
        __MEMBER_TAG__: 'membership',
      }
    : {
        __MEMBER_IDENTIFIER__: 'user_role_id',
        __MEMBER_NOT_FOUND__: 'member_not_found',
        __MEMBER_PREFIX__: 'uro_',
        __MEMBER_TAG__: 'user-role',
      }
}

/** Every file of the app's template groups, with this project's tokens in place. */
export function generateWebTemplateFiles(
  context: Pick<
    WebTemplateContext,
    'audience' | 'baseLocale' | 'features' | 'kind' | 'project' | 'scope'
  >,
): GeneratedFiles {
  const tokens: Record<string, string> = {
    ...contactTokensOf(context.features),
    __AUDIENCE__: context.audience,
    __AUDIENCE_PASCAL__: pascalCase(context.audience),
    __BASE_LOCALE__: context.baseLocale,
    __INVITATION_APP__: productAppOf(context.features),
    ...memberTokensOf(context.features),
    __PRODUCT_APP__: productAppOf(context.features),
    __PROJECT__: context.project,
    __SCOPE__: context.scope,
  }
  const managesTeam =
    context.audience === 'backoffice' && hasCompany(context.features)

  return Object.assign(
    {},
    managesTeam ? teamScreensOf(tokens, context.features) : {},
    ...webTemplateGroups(context.kind, context.audience, context.features).map(
      (group) =>
        templateSources(
          join(WEB_TEMPLATE_DIRECTORY, group),
          tokens,
          context.features,
        ),
    ),
  )
}

function isMultilingual(context: WebTemplateContext): boolean {
  return context.locales.length > 1
}

/** The applications of the project the sign-in application sends a person back to. */
function signInAppsOf(context: WebTemplateContext): string[] {
  return [
    ...new Set([
      ...(context.features.has('app_backoffice')
        ? [
            'backoffice',
          ]
        : []),
      productAppOf(context.features),
    ]),
  ]
}

function indent(source: string, spaces: number): string {
  const pad = ' '.repeat(spaces)

  return source
    .split('\n')
    .map((line) => `${pad}${line}`)
    .join('\n')
}

/**
 * The root route: providers and `Outlet`, nothing else (ARC-DEL-1, RTE-2).
 * Every value the providers need is read in `RootLayout`; the route only
 * aggregates it, the outlet and the boundary.
 */
function renderRootRoute(scope: string): string {
  return `import { createRootRoute, Outlet } from '@tanstack/react-router'
import { ApplicationRootError } from '${scope}/web-ui'

import { RootLayout } from '@/layouts/root-layout/root-layout'

export const Route = createRootRoute({
  component: RootRoute,
  errorComponent: ApplicationRootError,
})

function RootRoute() {
  return (
    <RootLayout>
      <Outlet />
    </RootLayout>
  )
}
`
}

/**
 * The root layout: the single \`TuryProvider\`, fed the component messages
 * and the formatting locale of the \`IntlProvider\` that \`main.tsx\` mounts
 * above the router, the query cache and the denial codes — plus, in a product
 * app, the session and what follows the profile (its permissions, its zone).
 */
function renderRootLayout(context: WebTemplateContext): string {
  const scope = context.scope
  const isAuth = context.kind === 'auth'
  const screens = '{children}'
  const outcomes = isAuth
    ? screens
    : `<UserProfileProvider>\n${indent(screens, 2)}\n</UserProfileProvider>`
  const inner = `        <QueryClientProvider client={queryClient}>
          <DataOutcomeContext value={outcomeConfig}>
${indent(outcomes, 12)}
          </DataOutcomeContext>
        </QueryClientProvider>`
  const body = isAuth
    ? inner
    : `      <AuthProvider client="${context.audience}" pending={<Loader />}>
${inner}
      </AuthProvider>`
  return `import { QueryClientProvider } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
${isAuth ? '' : `import { AuthProvider } from '${scope}/oauth-clients/react'\n`}import { IAM_DENIAL_CODES, ${isAuth ? '' : 'NOT_FOUND_CODES, '}PRODUCT_FORMAT } from '${scope}/web-ui'
import themeDefaults from '${scope}/theme/web/defaults'
import { DataOutcomeContext } from '@turystack/react-hooks'
import {
  useComponentMessages,
  useDataOutcomeConfig,
} from '@turystack/react-i18n'
import { createQueryClient, useContentLocaleRefresh } from '@turystack/react-query-sdk/runtime'
import { ${isAuth ? '' : 'Loader, '}TuryProvider } from '@turystack/react-ui'
import { useMemo } from 'react'
import { useLocale } from 'use-intl'

import { localeTags } from '@/i18n/index'
import type { RootLayoutProps } from '@/layouts/root-layout/root-layout.types'
${
  isAuth
    ? ''
    : "import { UserProfileProvider } from '@/features/account/components/user-profile-provider/user-profile-provider'\n"
}
/** One cache for the whole load: retries only where a second try can answer differently. */
const queryClient = createQueryClient()

/**
 * The only ${isAuth ? 'provider tree' : 'authentication'} this application contains.
 *${
   isAuth
     ? ''
     : `
 * \`AuthProvider\` decides, before the first paint, whether this load has a
 * session — so a protected screen never flashes and a signed-in person never
 * sees a redirect. Signing in happens in the auth application; nothing here
 * reads a token, a cookie or storage.
 *`
}
 * The theme's component defaults (\`theme/web/defaults\`) are its behaviour —
 * a floating label, a field size — handed to every component here, beside the
 * look \`styles.css\` imports.
 *
 * The component messages and the formatting locale follow the \`IntlProvider\`
 * above the router, so switching the language switches every word on the
 * screen. A language whose messages failed to load keeps the current one,
 * without a word: there is nothing the person can do about it but try again. *
 * Every link React UI renders — a page's way back, a breadcrumb, a button or
 * a card with an href — follows the router (\`navigation\`): a plain click
 * on an address of this app is a client navigation, never a document load;
 * a modified click, a new tab or an outside address stays the browser's.
 */
export function RootLayout({ children }: RootLayoutProps) {
  const componentMessages = useComponentMessages()
  const locale = useLocale()
  const outcomeConfig = useDataOutcomeConfig({
    denialCodes: IAM_DENIAL_CODES,${isAuth ? '' : '\n    notFoundCodes: NOT_FOUND_CODES,'}
  })
  const format = useMemo(
    () => ({
      ...PRODUCT_FORMAT,
      locale: localeTags[locale],
    }),
    [
      locale,
    ],
  )
  const router = useRouter()

  // The content the API translates is read again in the new language.
  useContentLocaleRefresh(queryClient, localeTags[locale])

  const navigation = useMemo(
    () => ({
      navigate: (href: string) => {
        void router.navigate({
          href,
        })
      },
    }),
    [
      router,
    ],
  )

  return (
    <TuryProvider
      defaultColorScheme="system"
      defaults={themeDefaults}
      format={format}
      messages={componentMessages}
      navigation={navigation}
    >
${body}
    </TuryProvider>
  )
}
`
}

function renderRootLayoutTypes(): string {
  return `import type { PropsWithChildren } from 'react'

export type RootLayoutProps = PropsWithChildren
`
}

/**
 * The entry point: the stage's `/config.json` — the build is the same bytes
 * in every stage, so the API's address is never compiled in — and the
 * reader's messages are read together, before the first render, so the first
 * paint is already in the reader's language. Then the SDK's client and the
 * auth client are configured once: the API's address, the language every
 * request asks in, read from the document the locale provider keeps current,
 * and — in a product app — how a session found over is renewed, or ended.
 */
function renderMain(context: WebTemplateContext): string {
  const isAuth = context.kind === 'auth'
  const { scope } = context
  const session = isAuth
    ? ''
    : `
    session: {
      onEnded: endSession,
      renew: () => renewSession('${context.audience}'),
    },`

  return `import { RouterProvider } from '@tanstack/react-router'
import { ${isAuth ? 'configureAuthClient' : 'configureAuthClient, endSession, renewSession'} } from '${scope}/oauth-clients/react'
import { idempotentFetch, loadSiteConfig } from '${scope}/web-ui/client'
import { initialLocale, LocaleProvider } from '@turystack/react-i18n'
import { configureClient } from '@turystack/react-query-sdk/runtime'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { catalog } from '@/i18n/index'
import { router } from '@/router'

import './styles.css'

// The wait lives in a function: a chunk the page needs may import this very
// file, and awaiting at the top each would wait for the other forever.
async function start() {
  const locale = initialLocale(catalog)
  const [site, messages] = await Promise.all([
    loadSiteConfig(),
    catalog.loadMessages(locale),
  ])

  configureClient({
    baseURL: site.apiBaseUrl,
    fetch: idempotentFetch,
    locale: () => document.documentElement.lang,${session}
  })
  configureAuthClient({
    apiBaseUrl: site.apiBaseUrl,
  })

  const container = document.getElementById('root')

  if (!container) {
    throw new Error('Root container not found')
  }

  document.documentElement.lang = catalog.localeTags[locale]

  createRoot(container).render(
    <StrictMode>
      <LocaleProvider
        catalog={catalog}
        locale={locale}
        messages={messages}
      >
        <RouterProvider router={router} />
      </LocaleProvider>
    </StrictMode>,
  )
}

void start()
`
}

/**
 * Runs before every spec, after the preset's cleanup, from the app's root
 * (a config file lives where the package does):
 *
 * - the axe matchers;
 * - browser storage emptied before each case, since the chosen locale lives
 *   there and no case may start from the last one's choice;
 * - the \`matchMedia\` jsdom lacks, which React UI's toaster asks for the
 *   colour scheme.
 */
function renderTestSetup(context: WebTemplateContext): string {
  const isAuth = context.kind === 'auth'
  // What \`main.tsx\` reads before the first render, read once for every spec
  // the same way: from \`/config.json\`, here answered by a stub.
  const siteConfig = `

// The stage's /config.json, read as main.tsx reads it before the first render.
vi.stubGlobal(
  'fetch',
  async () =>
    new Response(
      JSON.stringify({
        apiBaseUrl: 'http://localhost:3000',
        origins: {
${signInAppsOf(context)
  .map((app) => `          ${app}: '${devUrl(app, context.project)}',`)
  .join('\n')}
        },
        stage: 'dev',
      }),
    ),
)
await loadSiteConfig()
vi.unstubAllGlobals()`

  // The real client, over a network the specs answer.
  const testClient = `configureClient({
  baseURL: 'http://localhost:3000',
  fetch: answeringFetch,
})`

  // What is this project's goes here, not into the harness: its messages, its
  // denial codes and — in a product app — the session every spec runs under,
  // in the shape \`useSession\` answers with. \`expire\` is the door to
  // sign-in: what a piece owes is calling it, so a spec asserts on it.
  return renderComponentTestSetup({
    configuration: isAuth
      ? `${testClient}

configureTestHarness({
  catalog,
  denialCodes: IAM_DENIAL_CODES,
  messages,
})${siteConfig}`
      : `const testSession: SessionContextValue = {
  expire: vi.fn(),
  session: {
    expires_at: Number.MAX_SAFE_INTEGER,
  },
}

/** As in the app: the session is open, and an accepted write makes stale what it changes. */
function TestSession({ children }: TestHarnessChildren) {
  const queryClient = useQueryClient()

  useEffect(
    () => connectInvalidation(queryClient),
    [
      queryClient,
    ],
  )

  return createElement(
    SessionContext,
    {
      value: testSession,
    },
    children,
  )
}

${testClient}

configureTestHarness({
  catalog,
  denialCodes: IAM_DENIAL_CODES,
  messages,
  wrapper: TestSession,
})${siteConfig}`,
    imports: `${isAuth ? "import { vi } from 'vitest'\n" : "import { useQueryClient } from '@tanstack/react-query'\nimport { createElement, useEffect } from 'react'\nimport { vi } from 'vitest'\n"}
import { ${isAuth ? 'configureClient' : 'configureClient, connectInvalidation'} } from '@turystack/react-query-sdk/runtime'
import {
  configureTestHarness,${isAuth ? '' : '\n  type TestHarnessChildren,'}
} from '@turystack/react-testing'
${
  isAuth
    ? ''
    : `
import {
  SessionContext,
  type SessionContextValue,
} from '${context.scope}/oauth-clients/react'`
}
import { IAM_DENIAL_CODES } from '${context.scope}/web-ui'
import { loadSiteConfig } from '${context.scope}/web-ui/client'
import { answeringFetch } from '${context.scope}/web-ui/testing'

import { catalog } from '@/i18n/index'
import messages from '@/i18n/${context.baseLocale}/index'
`,
  })
}

/**
 * The test run: the preset's — whose coverage scope is the business scope of
 * `@turystack/config`, the list the gate reads too — plus the app's setup at
 * its root and a clean slate before each case: mocks reset, spies restored,
 * stubbed globals and environment put back, so no spec restates it.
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
 * The root layout: the providers it mounts reach the screens, and a language
 * whose messages failed to load keeps the screen as it was, without a word.
 * In a product app the session is the harness's — \`AuthProvider\` is let
 * through — and the profile the layout follows is read at the client, never
 * at the network.
 */
function renderRootLayoutTest(context: WebTemplateContext): string {
  const isAuth = context.kind === 'auth'
  return `import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRouterState } from '@tanstack/react-router'
import { describe, expect, it, vi } from 'vitest'

import { useLocaleSwitch } from '@turystack/react-i18n'
import { Button } from '@turystack/react-ui'

import { catalog, type Locale } from '@/i18n/index'
import messages from '@/i18n/${context.baseLocale}/index'
${isAuth ? '' : `import { answerWith } from '${context.scope}/web-ui/testing'\nimport { makeProfile } from '@/support/test/fixtures/profile'\nimport { getProfile } from '@/~sdk/profile/get-profile'\n`}import { renderWithProviders } from '@turystack/react-testing'

import { RootLayout } from './root-layout'
${
  isAuth
    ? ''
    : `
const read = vi.fn()

vi.mock('${context.scope}/oauth-clients/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('${context.scope}/oauth-clients/react')>()),
  AuthProvider: ({ children }: { children: unknown }) => children,
}))

answerWith(getProfile, read)
`
}
let switchLocale: ((next: Locale) => void) | undefined

function Screen() {
  switchLocale = useLocaleSwitch<Locale>().switchLocale
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

  return (
    <>
      the screen
      <Button href="/elsewhere">Elsewhere</Button>
      <output aria-label="pathname">{pathname}</output>
    </>
  )
}

function mount() {
${isAuth ? '' : '  read.mockResolvedValue(makeProfile())\n\n'}  return renderWithProviders(
    <RootLayout>
      <Screen />
    </RootLayout>,
    {
      router: true,
    },
  )
}

describe('the root layout', () => {
  it('renders the screens under the providers it mounts', async () => {
    mount()

    expect(await screen.findByText('the screen')).toBeDefined()
  })

  it('follows a link of this app through the router, not a document load', async () => {
    mount()

    const link = await screen.findByRole('link', {
      name: 'Elsewhere',
    })

    await userEvent.click(link)
    await vi.waitFor(() => {
      expect(
        screen.getByRole('status', {
          name: 'pathname',
        }).textContent,
      ).toBe('/elsewhere')
    })
  })

  it('keeps the screen, without a word, when a language failed to load', async () => {
    const load = vi
      .spyOn(catalog, 'loadMessages')
      .mockRejectedValueOnce(new Error('offline'))

    mount()
    await screen.findByText('the screen')

    act(() => switchLocale?.('${context.baseLocale}'))

    await vi.waitFor(() => {
      expect(load).toHaveBeenCalled()
    })
    expect(screen.getByText('the screen')).toBeDefined()
    expect(screen.queryByText(messages.app.errors.unexpected)).toBeNull()
  })
})
`
}

/**
 * The two ceilings of PRF-4, in kB of gzip, which `webBuild` holds every
 * build to: what the first paint downloads, and what the heaviest page does.
 */
const BUNDLE_BUDGETS: Record<
  WebTemplateContext['kind'],
  {
    firstLoad: number
    page: number
  }
> = {
  audience: {
    firstLoad: 310,
    page: 700,
  },
  auth: {
    firstLoad: 260,
    page: 500,
  },
}

/** What the sign-in app's README says of the providers the project asked for. */
function socialReadme(features: Features): string {
  const providers = socialProvidersOf(features)
  const has = (id: (typeof providers)[number]['id']) =>
    providers.some((provider) => provider.id === id)
  const keys = listed([
    ...(has('google')
      ? [
          '`GOOGLE_CLIENT_ID`',
        ]
      : []),
    ...(has('apple')
      ? [
          '`APPLE_CLIENT_ID`',
        ]
      : []),
    ...(has('microsoft')
      ? [
          '`MICROSOFT_CLIENT_ID` (and `MICROSOFT_TENANT_ID`)',
        ]
      : []),
    ...(has('facebook')
      ? [
          '`FACEBOOK_APP_ID`',
        ]
      : []),
  ])
  const answers = [
    ...(has('google')
      ? [
          '- Google answers an ID token there.',
        ]
      : []),
    ...(has('microsoft')
      ? [
          '- Microsoft answers an ID token there: enable ID tokens for the app.',
        ]
      : []),
    ...(has('facebook')
      ? [
          '- Facebook answers a user access token there.',
        ]
      : []),
    ...(has('apple')
      ? [
          '- Apple signs in through Sign in with Apple JS, in its own window, with\n  that address as its return URL.',
        ]
      : []),
  ].join('\n')

  return `
## Social sign-in

One button per provider the stage's \`/config.json\` lists in
\`socialProviders\` — none when it lists none. A provider is listed where its
public id is set — ${keys} — in
this app's \`.env\` locally, in SSM for a stage (the keys \`infra/infra.ts\`
declares in \`secrets\`), the same values the API verifies with.

Each button runs the provider's own browser flow and posts the credential to
\`signInWithProvider\` inside the transaction in progress. Register
\`<this app's origin>/social-callback\` as the redirect URI at every provider:

${answers}
`
}

export function generateWebFiles(context: WebTemplateContext): GeneratedFiles {
  const scope = context.scope

  const isAuth = context.kind === 'auth'
  const budget = BUNDLE_BUDGETS[context.kind]
  const social = isAuth && context.features.has('sign_in_social')
  const socialEnv = social
    ? `# -----------------------------------------------------------------------------
# Social sign-in: one button per provider whose public id is set here — the
# same ids as the root .env, where the API verifies them. A stage's come
# from SSM, the keys infra/infra.ts declares in secrets.
# -----------------------------------------------------------------------------
${socialEnvLines(context.features, {
  secrets: false,
})}
`
    : ''
  // What the Vite server answers as /config.json in development and preview —
  // the values the infra writes per stage — never compiled into the build.
  // The sign-in application starts an invitation's sign-in from the
  // application it joins: an invitation is accepted inside a pending
  // authorization, and only a product application can open one.
  const env = `# -----------------------------------------------------------------------------
# /config.json in development: the API this app calls. A stage's comes from
# the infra, written beside the build; nothing here is compiled in.
# -----------------------------------------------------------------------------
API_URL=${context.apiBaseUrl}
${
  isAuth
    ? `# -----------------------------------------------------------------------------
# The applications a sign-in starts from: where a person who opened this app
# on its own goes back to. The ${productAppOf(context.features)} also opens an invitation's link
# -----------------------------------------------------------------------------
${signInAppsOf(context)
  .map((app) => `${originEnvName(app)}=${devUrl(app, context.project)}`)
  .join('\n')}
${socialEnv}`
    : ''
}`

  const files: GeneratedFiles = {
    // This app keeps its own .env, unlike the backend: the Vite server reads
    // it into the /config.json it answers, which the browser reads at boot.
    '.env': env,
    '.env.example': env,
    '.gitignore': `coverage\ndist\n${WEB_E2E_RESULTS}\n.env\nnode_modules\n`,
    'biome.jsonc': renderBiomeConfig({
      kind: 'frontend',
      nested: true,
      scope,
    }),
    'index.html': `<!doctype html>
<html lang="${LOCALE_TAGS[context.baseLocale]}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link href="/${BRAND_MARK}" rel="icon" type="image/svg+xml" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`,
    'package.json': renderManifest({
      dependencies: sortedRecord(context.dependencies),
      devDependencies: sortedRecord(context.devDependencies),
      engines: {
        node: '>=24',
      },
      name: `${scope}/${context.name}`,
      portless: portlessScripts(context.name, context.project, 'vite').portless,
      private: true,
      scripts: {
        ...portlessScripts(context.name, context.project, 'vite').scripts,
        // `api:generate` is this app alone, from the contract as it stands.
        // The root's runs `sdk:generate` once per app after one `openapi`, and
        // runs first in `build` and `typecheck`, so a screen that disagrees
        // with the contract stops compiling.
        // By name: a path filter resolves against the app's own folder.
        'api:generate': `pnpm --filter ${scope}/api run openapi && react-query-sdk generate`,
        build: 'tsc --noEmit && vite build',
        check: 'biome check .',
        'check:fix': 'biome check --write .',
        format: 'biome format --write .',
        lint: 'biome lint .',
        prebuild: 'tsr generate',
        // Before `dev:app`, which portless runs; `dev` itself only starts it.
        'predev:app': 'tsr generate',
        pretypecheck: 'tsr generate',
        'routes:generate': 'tsr generate',
        'sdk:generate': 'react-query-sdk generate',
        test: 'vitest run',
        'test:coverage': 'vitest run --coverage',
        ...WEB_E2E_SCRIPTS,
        typecheck: 'tsc --noEmit',
      },
      type: 'module',
      version: '0.0.0',
    }),
    'README.md': isAuth
      ? `# ${scope}/${context.name}

The sign-in application — every authentication screen in this repository lives
here, and nowhere else.

A product application redirects the browser to the API's \`/authorize\`, which
validates the request and sends it here with \`?transaction_id=<transaction>&client_id=<product>\`. This app
authenticates the person and posts to the API, which answers with where to send
the browser back to, carrying a single-use authorization code.

\`\`\`text
apps/<product>  →  /api/v1/auth/authorize?client_id=…&code_challenge=…
apps/auth       →  ?transaction_id=…&client_id=…   ${signInWaysOf(context.features)}
API             →  302 back to the product, ?code=…
apps/<product>  →  POST /api/v1/auth/token   →  httpOnly cookies
\`\`\`

${context.features.has('sign_up_form') ? 'Sign-in and sign-up go' : 'Sign-in goes'} through the SDK in \`src/~sdk/\`, generated from the
contract, so the ${context.features.has('sign_up_form') ? 'form' : 'screen'} and the route cannot disagree.
${social ? socialReadme(context.features) : ''}`
      : `# ${scope}/${context.name}

The **${context.audience}** application.

## Authentication

There is none here, and that is the design. \`<AuthProvider client="${context.audience}">\`
in \`src/routes/__root.tsx\` is the entire integration: it decides before the
first paint whether this load has a session, sends the browser to the auth
application when it does not, and completes the code exchange on the way back.

Nothing in this application reads a token, a cookie or storage. The session
arrives as httpOnly cookies the page cannot see.

When a request finds the session over — answered \`access.unauthorized\` — the
client renews it once, for every request that found it so, and sends each
again. If the API refuses to renew, \`endSession\`
(\`${scope}/oauth-clients/react\`) hands it back to \`AuthProvider\`, which sends
the browser to sign in and back to the same address. No screen handles a 401
of its own.

## API

This app consumes the **${context.audience}** audience, generated into
\`src/~sdk/\` by \`@turystack/react-query-sdk\` from
\`apps/api/openapi/${context.audience}.json\`, which the API's \`openapi\` writes from
its contract. No server is involved, and \`src/~sdk/\` is never edited by hand.

There is one file per operation and no index: a screen imports
\`~sdk/<tag>/<operation>\` and, for a record, \`~sdk/types/<entity>\`, with no
wrapper between. The client is configured once, in \`src/main.tsx\`.

A write marks stale every read of its own tag. What it changes in another tag
is said once, in \`invalidates\` of \`react-query-sdk.config.ts\`, never in a
screen. A refusal is an \`ApiError\`, whose \`code\` is the catalogue's.

\`\`\`bash
pnpm --filter ./apps/${context.name} api:generate
\`\`\`

## Ownership

- \`src/routes/\` owns route state and navigation.
- \`src/layouts/\` builds the product shells from React UI's layout primitives.
- Business components live in \`src/features/{feature}/components/\`.
- No file of this app is an index: every import names the file that defines
  what it takes. Only \`src/i18n/\` and the routes keep that name.
- Another feature takes a component or a hook of a feature, by its own file,
  and never a \`support/\` file; what two features share is in \`src/support/\`.
- A feature's root holds only its folders: a list's shape
  (\`<list>.query.ts\`), its constants and a route's search types live in
  \`src/features/{feature}/support/{concern}/\`.
- \`src/ui/\` starts empty: the denied surface is React UI's \`Unavailable\`.
  What React UI lacks is solved with what it ships,
  and the person is told what is missing: a primitive of the project is built
  there only when they ask for it.
- An unexpected failure is reported through \`reportError\` of \`${scope}/web-ui\`,
  one for every app of the repository: a vendor SDK is wired in there, and
  nowhere else. The root's error boundary and the read failure live there too.
- Specs mount through the one harness, \`@turystack/react-testing\`
  (\`renderWithProviders\`, \`apiFailure\`), and answer the API with
  \`answerWith\` of \`${scope}/web-ui/testing\`. The harness is what \`vitest.setup.ts\` — at the
  app's root — configures with this app's messages${isAuth ? '' : ' and its session'};
  \`src/support/test/\` holds the app's own fixtures.
- \`webBuild\` in \`vite.config.ts\` holds the two bundle budgets — the first
  load and the heaviest page: a build over either fails.
- \`src/support/\` holds what is not a component and not the API: the test
  fixtures${
    isAuth
      ? ''
      : `, and the types this app's SDK registers with \`${scope}/web-ui\`
  (\`web-ui-register\`)`
  }.
- \`src/hooks/\` is a reservation: tracked and empty until a real concern
  arrives.
`,
    // The document the API's `openapi` writes: no server and no resolvable
    // `*.localhost`. The console, the backoffice and the sign-in app bring
    // their own, in `templates/web`.
    'react-query-sdk.config.ts': `import { defineConfig } from '@turystack/react-query-sdk'

export default defineConfig({
  input: '../api/openapi/${context.audience}.json',
  // What a write makes stale besides the reads of its own tag.
  invalidates: {
    // The write answers the new profile, and the screen keeps it.
    Profile: false,
    // The session is over: nothing is left to read.
    signOut: false,
    // A file on its way changes nothing: the write that takes it does.
    signUploadUrl: false,
  },
})
`,
    'src/features/.gitkeep': '',
    'src/hooks/.gitkeep': '',
    'src/layouts/root-layout/root-layout.test.tsx':
      renderRootLayoutTest(context),
    'src/layouts/root-layout/root-layout.tsx': renderRootLayout(context),
    'src/layouts/root-layout/root-layout.types.ts': renderRootLayoutTypes(),
    'src/main.tsx': renderMain(context),
    // Search values stay the flat text the address carries: a list's search
    // is the query-dsl wire, and the default JSON reading would turn
    // \`page=2\` into a number and write it back quoted (LST-1).
    'src/router.tsx': `import {
  createRouter,
  parseSearchWith,
  stringifySearchWith,
} from '@tanstack/react-router'
import { announceDesignPage } from '${scope}/web-ui'

import { routeTree } from '@/routeTree.gen'

export const router = createRouter({
  parseSearch: parseSearchWith(String),
  routeTree,
  stringifySearch: stringifySearchWith(String),
})

// In the blueprint's Design, the app runs in a frame and tells it each page
// it lands on. Only in development, and only inside a frame.
const framedInDevelopment = import.meta.env.DEV && window.parent !== window

if (framedInDevelopment) {
  announceDesignPage(router)
}

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
`,
    'src/routes/__root.tsx': renderRootRoute(scope),
    'src/routes/.gitkeep': '',
    // The theme comes last: it overrides the library's own appearance, and it
    // is the repository's `web` theme rather than a copy per app.
    'src/styles.css': `@import 'tailwindcss';
@import '@turystack/react-ui/styles.css';
@import '${scope}/theme/web';
`,
    'src/support/.gitkeep': '',
    'src/ui/.gitkeep': '',
    'tsconfig.json': renderWebTsconfig(),
    'vite.config.ts': `import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import { webBuild } from '@turystack/frontend-config/vite'
import {
  renderSiteConfig,
  SITE_CONFIG_FILE,${social ? '\n  socialProvidersOf,' : ''}
} from '@turystack/infra/site-config'
import react from '@vitejs/plugin-react'
import {
  defineConfig,
  loadEnv,
  type Plugin,
  type PreviewServer,
  type ViteDevServer,
} from 'vite'

import brandData from '${scope}/brand/brand.json' with { type: 'json' }

const ORIGIN = /^([A-Z][A-Z0-9_]*)_ORIGIN$/u

/**
 * \`/config.json\` in development and preview, in the shape the infra writes
 * into the site of a stage: \`API_URL\` of the app's \`.env\` (or the shell),
${
  social
    ? ` * each \`<APP>_ORIGIN\` as \`origins.<app>\`, and each social provider whose
 * public id is set (\`${socialProvidersOf(context.features)[0]?.environment[0]}\`…) as \`socialProviders\`. The
 * build ships no config.json, so one build serves every stage.`
    : ` * and each \`<APP>_ORIGIN\` as \`origins.<app>\`. The build ships no
 * config.json, so one build serves every stage.`
}
 */
function siteConfig(): Plugin {
  const serve = (server: PreviewServer | ViteDevServer) => {
    const environment = loadEnv(server.config.mode, server.config.root, '')
    const apiBaseUrl = environment.API_URL

    if (!apiBaseUrl) {
      throw new Error('API_URL is not set: the app reads it from /config.json — add it to .env')
    }

    const origins = Object.fromEntries(
      Object.entries(environment).flatMap(([key, value]) => {
        const app = ORIGIN.exec(key)?.[1]

        return app
          ? [
              [
                app.toLowerCase().replaceAll('_', '-'),
                value,
              ],
            ]
          : []
      }),
    )
    const text = renderSiteConfig({
      apiBaseUrl,
      origins,${social ? '\n      socialProviders: socialProvidersOf(environment),' : ''}
      stage: 'dev',
    })

    server.middlewares.use(\`/\${SITE_CONFIG_FILE}\`, (_request, response) => {
      response.setHeader('Cache-Control', 'no-cache')
      response.setHeader('Content-Type', 'application/json')
      response.end(text)
    })
  }

  return {
    configurePreviewServer: serve,
    configureServer: serve,
    name: 'site-config',
  }
}

const SCHEME_BACKGROUNDS = {
  dark: brandData.colors.text,
  light: brandData.colors.background,
}

/**
 * The page's background before the stylesheet and the first render, in the
 * brand's colours — its page, and its text colour on a dark one — so a load
 * shows no white flash; and the browser's own colour in each scheme.
 */
function brandBackdrop(): Plugin {
  const style = \`html{background:\${SCHEME_BACKGROUNDS.light}}@media (prefers-color-scheme: dark){html{background:\${SCHEME_BACKGROUNDS.dark}}}\`

  return {
    name: 'brand-backdrop',
    transformIndexHtml: () => [
      {
        children: style,
        injectTo: 'head-prepend',
        tag: 'style',
      },
      ...Object.entries(SCHEME_BACKGROUNDS).map(([scheme, color]) => ({
        attrs: {
          content: color,
          media: \`(prefers-color-scheme: \${scheme})\`,
          name: 'theme-color',
        },
        injectTo: 'head' as const,
        tag: 'meta',
      })),
    ],
  }
}

/**
 * The tab's title, \`<brand> · <app>\`, written into \`index.html\` from the
 * brand package's data on every serve and build: a rebrand is
 * \`packages/brand\`, and no page spells the name.
 */
function brandTitle(app: string): Plugin {
  return {
    name: 'brand-title',
    transformIndexHtml: () => [
      {
        children: \`\${brandData.name} · \${app}\`,
        injectTo: 'head',
        tag: 'title',
      },
    ],
  }
}

export default defineConfig({
  plugins: [
    tanstackRouter({
      autoCodeSplitting: true,
      target: 'react',
    }),
    react(),
    tailwindcss(),
    siteConfig(),
    brandTitle('${titleCase(context.name)}'),
    brandBackdrop(),
    webBuild({
      budget: {
        firstLoad: ${budget.firstLoad},
        page: ${budget.page},
      },
    }),
  ],
  // The brand's files, one of each for every app: the brand package's
  // \`public/\` is served and shipped as this app's public root — the favicon,
  // the marks, and the logo every e-mail loads from the sign-in app's origin.
  publicDir: '../../packages/brand/${BRAND_PUBLIC_DIRECTORY}',
  resolve: {
    // \`@/\` resolves against the tsconfig of the file that imports it: the
    // app's own src here, a workspace package's src inside that package (read
    // through its \`development\` export, no build needed).
    tsconfigPaths: true,
  },
  // Development only: the blueprint's Design frames this app and reads the
  // page from the Referer, which the default policy cuts to the origin.
  server: {
    headers: {
      'Referrer-Policy': 'no-referrer-when-downgrade',
    },
  },
})
`,
    'vitest.config.ts': VITEST_CONFIG,
    'vitest.setup.ts': renderTestSetup(context),
  }

  Object.assign(
    files,
    generateWebI18nFiles({
      audience: context.kind === 'auth' ? undefined : context.audience,
      baseLocale: context.baseLocale,
      domains: context.domains,
      features: context.features,
      kind: context.kind,
      locales: context.locales,
      scope,
    }),
  )

  const screens = {
    audience: context.audience,
    baseLocale: context.baseLocale,
    features: context.features,
    locales: context.locales,
    people: context.people,
    scope,
  }

  // One E2E suite, two targets, in a browser: E2E Tests in every pull
  // request on the local target, E2E Smoke after every deploy, E2E Full
  // every night (\`playwright.config.ts\`, \`e2e/\`).
  Object.assign(
    files,
    generateWebE2eFiles({
      audience: context.audience,
      baseLocale: context.baseLocale,
      features: context.features,
      kind: context.kind,
      locales: context.locales,
      people: context.people,
      scope,
    }),
  )

  if (isAuth) {
    Object.assign(files, generateAuthScreens(screens))
    Object.assign(files, generateWebTemplateFiles(context))

    return files
  }

  // The shell, the routes that wire it and the pages in it. A route only
  // composes; the screens and their tests live in the features, and a route
  // is proved by the app's e2e project, never by a test beside it.
  Object.assign(files, generateAudienceScreens(screens))
  // The person's own account: this audience's reads and writes, handed to
  // the pieces of \`packages/web-ui\` as data and events.
  Object.assign(
    files,
    generateAccountFeatureFiles({
      audience: context.audience,
      baseLocale: context.baseLocale,
      features: context.features,
      multilingual: isMultilingual(context),
      scope,
      secured: isSecuredAudience(context.audience),
    }),
  )
  // The route exists so the router does not 404 on the way back from sign-in.
  // What happens here is AuthProvider's job: it sees the code in the URL,
  // exchanges it, and replaces the history entry with wherever the person was
  // heading.
  files[`src/routes${CALLBACK_PATH}.tsx`] =
    `import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('${CALLBACK_PATH}')({
  component: () => null,
})
`
  Object.assign(files, generateWebTemplateFiles(context))

  return files
}
