import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { SupportedLocale } from '../../../workspace/locales.js'
import { camelCase } from '../../../workspace/names.js'
import type { AppPeople } from '../../create/questions/types.js'
import { replaceTexts } from './replace-text.js'

// turystack-proof:pattern-data — this file emits a web app's source as text.

type PublicAppContext = {
  audience: string
  baseLocale: SupportedLocale
  locales: readonly SupportedLocale[]
  people: AppPeople
  scope: string
}

type OpenCopy = {
  description: string
  enter: string
  signIn: string
}

const OPEN_COPY: Record<SupportedLocale, OpenCopy> = {
  de: {
    description: 'Diese Seite öffnet sich ohne Anmeldung.',
    enter: 'Zu Ihrem Bereich',
    signIn: 'Anmelden',
  },
  en: {
    description: 'This page opens without signing in.',
    enter: 'Go to your area',
    signIn: 'Sign in',
  },
  es: {
    description: 'Esta página se abre sin iniciar sesión.',
    enter: 'Ir a su área',
    signIn: 'Iniciar sesión',
  },
  fr: {
    description: 'Cette page s’ouvre sans connexion.',
    enter: 'Accéder à votre espace',
    signIn: 'Se connecter',
  },
  it: {
    description: 'Questa pagina si apre senza accedere.',
    enter: 'Vai alla tua area',
    signIn: 'Accedi',
  },
  'pt-br': {
    description: 'Esta página abre sem entrar.',
    enter: 'Ir para a sua área',
    signIn: 'Entrar',
  },
}

const ROOT_LAYOUT = 'src/layouts/root-layout/root-layout.tsx'
const ROOT_LAYOUT_TEST = 'src/layouts/root-layout/root-layout.test.tsx'
const APP_LAYOUT = 'src/layouts/app-layout/app-layout.tsx'
const APP_LAYOUT_TEST = 'src/layouts/app-layout/app-layout.test.tsx'
const APP_LAYOUT_TYPES = 'src/layouts/app-layout/app-layout.types.ts'
const APP_ROUTE = 'src/routes/_app.tsx'
const HOME_ROUTE = 'src/routes/_app/index.tsx'
const HOME_E2E = 'e2e/index.e2e.test.ts'
const README = 'README.md'

function renderMessages(
  { baseLocale }: PublicAppContext,
  locale: SupportedLocale,
): string {
  const { description, enter, signIn } = OPEN_COPY[locale]
  const literal = `{
  description: '${description}',
  enter: '${enter}',
  signIn: '${signIn}',
}`

  if (locale === baseLocale) {
    return `export default ${literal} as const
`
  }

  const base = camelCase(baseLocale)

  return `import type { LocaleMessages } from '@turystack/i18n'

import type ${base} from '../../${baseLocale}/open/index.js'

export default ${literal} satisfies LocaleMessages<typeof ${base}>
`
}

function openMessages(
  files: GeneratedFiles,
  context: PublicAppContext,
): GeneratedFiles {
  return Object.fromEntries(
    context.locales.flatMap((locale) => {
      const barrel = `src/i18n/${locale}/index.ts`

      return [
        [
          barrel,
          replaceTexts(files[barrel] ?? '', [
            [
              "import iam from './iam/index.js'\n",
              "import iam from './iam/index.js'\nimport open from './open/index.js'\n",
            ],
            [
              '  // turystack:i18n-namespaces',
              '  open,\n  // turystack:i18n-namespaces',
            ],
          ]),
        ],
        [
          `src/i18n/${locale}/open/index.ts`,
          renderMessages(context, locale),
        ],
      ]
    }),
  )
}

function openRoute(scope: string): string {
  return `import { createFileRoute, Outlet } from '@tanstack/react-router'

import { OpenApplicationLayout } from '${scope}/web-ui'

export const Route = createFileRoute('/_open')({
  component: OpenRoute,
})

function OpenRoute() {
  return (
    <OpenApplicationLayout>
      <Outlet />
    </OpenApplicationLayout>
  )
}
`
}

function openIndexRoute(scope: string): string {
  return `import { createFileRoute } from '@tanstack/react-router'
import { useTranslations } from 'use-intl'

import { OpenSession } from '${scope}/oauth-clients/react'
import { ApplicationPage, OpenApplicationWelcome } from '${scope}/web-ui'

export const Route = createFileRoute('/_open/')({
  component: WelcomeRoute,
})

function WelcomeRoute() {
  const t = useTranslations('open')

  return (
    <ApplicationPage>
      <OpenSession>
        {({ session, signIn }) => (
          <OpenApplicationWelcome
            description={t('description')}
            enterLabel={t('enter')}
            homeHref="/home"
            onSignIn={signIn}
            signedIn={session !== null}
            signInLabel={t('signIn')}
          />
        )}
      </OpenSession>
    </ApplicationPage>
  )
}
`
}

function openE2e({ baseLocale, people, scope }: PublicAppContext): string {
  const isPlatform = people === 'platform'
  const suite = isPlatform ? 'expect, signInOperator, test' : 'expect, test'
  const signInImport = isPlatform
    ? ''
    : `import { signIn } from '${scope}/oauth-clients/e2e'\n`
  // Only an operator signs in to an app of the platform's team.
  const signedIn = isPlatform
    ? `await signInOperator(page, {
        label: 'operator-open',
        run,
      })`
    : `await page.waitForURL(/transaction_id=/u)
      await signIn(page, tenant)`

  return `import { ${suite} } from '@turystack/react-testing/e2e'

import { brand } from '${scope}/brand'
${signInImport}
import messages from '@/i18n/${baseLocale}/index'

const { open } = messages

test.describe('the page anyone opens', () => {
  test(
    'opens signed out, and signing in comes back to it',
    {
      tag: '@smoke',
    },
    async ({ page, ${isPlatform ? 'run' : 'tenant'} }) => {
      await page.goto('/')
      await expect(
        page.getByRole('heading', {
          level: 1,
          name: brand.name,
        }),
      ).toBeVisible()

      await page
        .getByRole('button', {
          exact: true,
          name: open.signIn,
        })
        .click()
      ${signedIn}
      await expect(
        page.getByRole('link', {
          exact: true,
          name: open.enter,
        }),
      ).toBeVisible()
    },
  )
})
`
}

function rootLayout(source: string, scope: string): string {
  return replaceTexts(source, [
    [
      `import { AuthProvider } from '${scope}/oauth-clients/react'`,
      `import { OpenAuthProvider } from '${scope}/oauth-clients/react'`,
    ],
    [
      "import { UserProfileProvider } from '@/features/account/components/user-profile-provider/user-profile-provider'\n",
      '',
    ],
    [
      ` * \`AuthProvider\` decides, before the first paint, whether this load has a
 * session — so a protected screen never flashes and a signed-in person never
 * sees a redirect. Signing in happens in the auth application; nothing here
 * reads a token, a cookie or storage.
`,
      ` * \`OpenAuthProvider\` holds no page back: the open tree (\`routes/_open\`)
 * renders signed out, and only the authenticated one (\`routes/_app\`) asks for
 * a session. Signing in happens in the auth application; nothing here reads a
 * token, a cookie or storage.
`,
    ],
    [
      '<AuthProvider ',
      '<OpenAuthProvider ',
    ],
    [
      '</AuthProvider>',
      '</OpenAuthProvider>',
    ],
    [
      `            <UserProfileProvider>
              {children}
            </UserProfileProvider>
`,
      `            {children}
`,
    ],
  ])
}

function rootLayoutTest(
  source: string,
  { audience, scope }: PublicAppContext,
): string {
  return replaceTexts(source, [
    [
      `const read = vi.fn()

vi.mock('${scope}/oauth-clients/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('${scope}/oauth-clients/react')>()),
  AuthProvider: ({ children }: { children: unknown }) => children,
}))

answerWith(getProfile, read)

`,
      '',
    ],
    [
      `import { answerWith } from '${scope}/web-ui/testing'\n`,
      '',
    ],
    [
      "import { makeProfile } from '@/support/test/fixtures/profile'\n",
      '',
    ],
    [
      "import { getProfile } from '@/~sdk/profile/get-profile'\n",
      '',
    ],
    [
      '  read.mockResolvedValue(makeProfile())\n\n',
      '',
    ],
    [
      "it('renders the screens under the providers it mounts'",
      "it('renders the screens signed out, under the providers it mounts'",
    ],
    [
      "import { describe, expect, it, vi } from 'vitest'\n",
      "import { afterEach, describe, expect, it, vi } from 'vitest'\n",
    ],
    [
      "import { RootLayout } from './root-layout'\n",
      `import {
  configureAuthClient,
  useOpenSession,
} from '${scope}/oauth-clients/react'

import { RootLayout } from './root-layout'
`,
    ],
    [
      "describe('the root layout', () => {\n",
      `function SignInAction() {
  const { signIn } = useOpenSession()

  return <Button onClick={signIn}>Sign in</Button>
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the root layout', () => {
  it('sends the action that needs a person to sign in to this app', async () => {
    const assign = vi.fn()

    configureAuthClient({
      apiBaseUrl: 'http://localhost:3000',
    })
    vi.stubGlobal('location', {
      assign,
      href: window.location.href,
      origin: window.location.origin,
      pathname: window.location.pathname,
      search: window.location.search,
    })
    renderWithProviders(
      <RootLayout>
        <SignInAction />
      </RootLayout>,
      {
        router: true,
      },
    )

    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Sign in',
      }),
    )
    await vi.waitFor(() => {
      expect(assign).toHaveBeenCalledTimes(1)
    })

    const target = new URL(String(assign.mock.calls[0]?.[0]))

    expect(target.pathname).toBe('/api/v1/auth/authorize')
    expect(target.searchParams.get('client_id')).toBe('${audience}')
  })

`,
    ],
  ])
}

function appRoute(source: string, scope: string): string {
  return replaceTexts(source, [
    [
      "import { AppLayout } from '@/layouts/app-layout/app-layout'\n",
      `import { Loader } from '@turystack/react-ui'

import { SessionBoundary } from '${scope}/oauth-clients/react'

import { UserProfileProvider } from '@/features/account/components/user-profile-provider/user-profile-provider'
import { AppLayout } from '@/layouts/app-layout/app-layout'
`,
    ],
    [
      `    <AppLayout
      onNavigate={navigate}
      pathname={pathname}
    >
      <Outlet />
    </AppLayout>
`,
      `    <SessionBoundary pending={<Loader />}>
      <UserProfileProvider>
        <AppLayout
          onNavigate={navigate}
          pathname={pathname}
        >
          <Outlet />
        </AppLayout>
      </UserProfileProvider>
    </SessionBoundary>
`,
    ],
  ])
}

function readme(source: string, audience: string): string {
  return replaceTexts(source, [
    [
      `There is none here, and that is the design. \`<AuthProvider client="${audience}">\`
in \`src/routes/__root.tsx\` is the entire integration: it decides before the
first paint whether this load has a session, sends the browser to the auth
application when it does not, and completes the code exchange on the way back.
`,
      `This app is public. \`src/routes/_open/\` renders signed out and waits for no
session; \`src/routes/_app/\` is the authenticated tree.
\`<OpenAuthProvider client="${audience}">\` in \`src/layouts/root-layout/\` wraps
both, and \`<SessionBoundary>\` in \`src/routes/_app.tsx\` sends who arrives
signed out to the auth application and back to the address they asked for.

An action of an open page that needs a person calls \`signIn\` of
\`useOpenSession()\`: the person signs in and comes back to that page.
`,
    ],
    [
      'hands it back to `AuthProvider`, which sends\nthe browser to sign in and back to the same address.',
      'hands it back to the providers: an open page\nstays, and an authenticated one sends the browser to sign in and back.',
    ],
  ])
}

/**
 * The app of a repository's public audience: the private one's files, with an
 * open route tree in front and the session asked for only by the pages that
 * need a person. The authenticated home moves to \`/home\`; \`/\` is anyone's.
 */
export function withOpenTree(
  files: GeneratedFiles,
  context: PublicAppContext,
): GeneratedFiles {
  const { audience, scope } = context
  const {
    [HOME_E2E]: homeE2e = '',
    [HOME_ROUTE]: homeRoute = '',
    ...rest
  } = files
  const text = (path: string) => rest[path] ?? ''

  return {
    ...rest,
    ...openMessages(files, context),
    [APP_LAYOUT]: replaceTexts(text(APP_LAYOUT), [
      [
        "to: '/',",
        "to: '/home',",
      ],
    ]),
    [APP_LAYOUT_TEST]: replaceTexts(text(APP_LAYOUT_TEST), [
      [
        'pathname="/"',
        'pathname="/home"',
      ],
    ]),
    [APP_LAYOUT_TYPES]: replaceTexts(text(APP_LAYOUT_TYPES), [
      [
        "ApplicationShellNavigation<'/'>",
        "ApplicationShellNavigation<'/home'>",
      ],
    ]),
    [APP_ROUTE]: appRoute(text(APP_ROUTE), scope),
    'e2e/home.e2e.test.ts': replaceTexts(homeE2e, [
      [
        "page.goto('/')",
        "page.goto('/home')",
      ],
    ]),
    [HOME_E2E]: openE2e(context),
    [README]: readme(text(README), audience),
    [ROOT_LAYOUT]: rootLayout(text(ROOT_LAYOUT), scope),
    [ROOT_LAYOUT_TEST]: rootLayoutTest(text(ROOT_LAYOUT_TEST), context),
    'src/routes/_app/home.tsx': replaceTexts(homeRoute, [
      [
        "createFileRoute('/_app/')",
        "createFileRoute('/_app/home')",
      ],
    ]),
    'src/routes/_open.tsx': openRoute(scope),
    'src/routes/_open/index.tsx': openIndexRoute(scope),
  }
}
