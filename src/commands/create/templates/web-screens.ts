import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { SupportedLocale } from '../../../workspace/locales.js'
import type { Features } from '../questions/features.js'
import type { AppPeople } from '../questions/types.js'
import { hasHistory } from './audit-copy.js'
import { hasNotices } from './notification-copy.js'
import {
  generatePagePermissionsFiles,
  type PagePermissions,
  pagePermissionsOf,
} from './page-permissions.js'

// turystack-proof:pattern-data — this file emits an app's screens as source text.

/**
 * The screens a product application is born with, after the showcase's
 * audiences (`ux-pattern-skill`, "Telas que o CLI gera"): its own frame — the
 * shell of `packages/web-ui` given its rail, what its session acts for and
 * its account — and an empty home. The person's own settings open from the
 * account menu, in a modal over the page; there is no profile page.
 */
export type ScreenContext = {
  /** The API audience a product app consumes; unused by the auth app. */
  audience: string
  baseLocale: SupportedLocale
  features: Features
  locales: readonly SupportedLocale[]
  /** Who uses the app; for the audiences `create` writes, its name says it. */
  people?: AppPeople
  /** The npm scope this repository's own packages live under. */
  scope: string
}

/**
 * The audiences whose contract carries the person's own security routes —
 * password, contact verification, sessions (`securityRoutes` in the
 * contract). An audience added later gets the profile and the sign-out only,
 * so its settings have no security sections either.
 */
export const SECURITY_AUDIENCES: readonly string[] = [
  'console',
  'backoffice',
]

/** Every project has companies, unless it was asked for people alone. */
export function hasCompany(features: Features | undefined): boolean {
  return features === undefined || features.has('company')
}

export function isSecuredAudience(audience: string): boolean {
  return SECURITY_AUDIENCES.includes(audience)
}

type RailEntry = {
  /** A `@turystack/react-icons` component. */
  icon: string
  /** Its words, under `app`. */
  label: string
  to: string
}

type RailSection = {
  /** The group's title, under `app`; none for the first, untitled group. */
  label?: string
  pages: RailEntry[]
}

const HOME_PAGE: RailEntry = {
  icon: 'HomeIcon',
  label: 'nav.home',
  to: '/',
}

/** The history, last in its group, in the apps that read one. */
function historyPageOf(audience: string, features?: Features): RailEntry[] {
  return hasHistory(audience, features)
    ? [
        {
          icon: 'HistoryIcon',
          label: 'nav.history',
          to: '/history',
        },
      ]
    : []
}

/**
 * The rail of each audience: the home, and the management areas its
 * contract carries — the organization's settings in the console, the
 * platform in the backoffice. An audience added later has the home alone,
 * so its rail grows with its contract.
 */
export function railOf(audience: string, features?: Features): RailSection[] {
  if (audience === 'console') {
    return [
      {
        pages: [
          HOME_PAGE,
        ],
      },
      {
        label: 'nav.organizationGroup',
        pages: [
          {
            icon: 'UsersIcon',
            label: 'nav.members',
            to: '/settings/members',
          },
          {
            icon: 'ShieldIcon',
            label: 'nav.roles',
            to: '/settings/roles',
          },
          ...historyPageOf('console', features),
        ],
      },
    ]
  }

  if (audience === 'backoffice' && !hasCompany(features)) {
    return [
      {
        pages: [
          HOME_PAGE,
        ],
      },
      {
        label: 'nav.platformGroup',
        pages: [
          {
            icon: 'UsersIcon',
            label: 'nav.people',
            to: '/users',
          },
          {
            icon: 'UserCheckIcon',
            label: 'nav.team',
            to: '/team',
          },
          {
            icon: 'ShieldIcon',
            label: 'nav.roles',
            to: '/roles',
          },
          ...historyPageOf('backoffice', features),
        ],
      },
    ]
  }

  if (audience === 'backoffice') {
    return [
      {
        pages: [
          HOME_PAGE,
        ],
      },
      {
        label: 'nav.platformGroup',
        pages: [
          {
            icon: 'Building2Icon',
            label: 'nav.organizations',
            to: '/organizations',
          },
          {
            icon: 'ShieldIcon',
            label: 'nav.team',
            to: '/team',
          },
          {
            icon: 'UsersIcon',
            label: 'nav.customers',
            to: '/customers',
          },
          ...historyPageOf('backoffice', features),
        ],
      },
    ]
  }

  return [
    {
      pages: [
        HOME_PAGE,
      ],
    },
  ]
}

/**
 * The apps the platform's own team works in: their rail's head is the
 * product's brand, never the organization the session acts for — that is the
 * platform organization itself, whose name says nothing to its team.
 */
export function isPlatformApp({
  audience,
  people,
}: {
  audience: string
  people?: AppPeople
}): boolean {
  return audience === 'backoffice' || people === 'platform'
}

/**
 * What an app adds to the shell for the organization its session acts for
 * (roadmap 33, items 7 and 24): the console's switcher — a card above the
 * first page, only when there is something to switch to (another
 * organization, or several workspaces) — and the management of the
 * organization and its workspaces, as sections of the account's settings.
 * The rail's head is the company's name and address, never a menu. Every
 * other app has neither.
 */
type RailSwitcher = {
  /** The account's prop that hands it the management sections. */
  account: string
  /** The card above the first page, as JSX. */
  element: string
  /** Its import lines. */
  from: string
  /** The lines, in the layout's body, that read whether to show it and what to manage. */
  setup: string
}

export function switcherOf(audience: string): RailSwitcher | undefined {
  if (audience === 'console') {
    return {
      account: 'management={organizationManagement}',
      element: 'switcherShown ? <OrganizationSwitcher /> : undefined',
      from: [
        "import { OrganizationSwitcher } from '@/features/organization/components/organization-switcher/organization-switcher'",
        "import { useOrganizationManagement } from '@/features/organization/hooks/use-organization-management/use-organization-management'",
        "import { useOrganizationSwitcherShown } from '@/features/organization/hooks/use-organization-switcher-shown/use-organization-switcher-shown'",
      ].join('\n'),
      setup:
        '  const switcherShown = useOrganizationSwitcherShown()\n  const organizationManagement = useOrganizationManagement()\n',
    }
  }

  return undefined
}

function renderRail(
  sections: RailSection[],
  pagePermissions: PagePermissions,
): string {
  return sections
    .map((section) => {
      const pages = section.pages
        .map(
          (page) => `            {
              icon: <${page.icon} size={16} />,
              label: t('${page.label}'),
${page.to in pagePermissions ? `              permissions: PAGE_PERMISSIONS['${page.to}'],\n` : ''}              to: '${page.to}',
            },`,
        )
        .join('\n')

      return `        {
${section.label ? `          label: t('${section.label}'),\n` : ''}          pages: [
${pages}
          ],
        },`
    })
    .join('\n')
}

/**
 * The app's own frame: the shell of `packages/web-ui` given this audience's
 * rail, its switcher, its account and the company its session acts for. The
 * shell — rail, header, landmarks — is the package's, so this file holds
 * only what no other app has. The account is the package's too
 * (`UserAccount`, or `UserAccountWithLanguage` where there is more than one
 * language), fed this audience's reads and writes here; the sessions are
 * read only while their section is on screen.
 */
function renderAppLayout(
  audience: string,
  features: Features,
  scope: string,
  multilingual: boolean,
  people: AppPeople | undefined,
): string {
  const sections = railOf(audience, features)
  const icons = [
    ...new Set(
      sections.flatMap((section) => section.pages.map((page) => page.icon)),
    ),
  ].sort()
  const pagePermissions = pagePermissionsOf(audience, features)
  const listsPages = Object.keys(pagePermissions).length > 0
  const switcher = switcherOf(audience)
  const secured = isSecuredAudience(audience)
  const namesCompany =
    hasCompany(features) &&
    !isPlatformApp({
      audience,
      people,
    })
  const holdsPreferences = hasNotices(audience, features)
  const holdsBell = holdsPreferences && features.has('notice_in_app')
  const noticeImports = [
    ...(holdsBell
      ? [
          "import { NotificationBell } from '@/features/notification/components/notification-bell/notification-bell'",
        ]
      : []),
    ...(holdsPreferences
      ? [
          "import { NotificationPreferences } from '@/features/notification/components/notification-preferences/notification-preferences'",
        ]
      : []),
  ]
  const account = multilingual ? 'UserAccountWithLanguage' : 'UserAccount'
  const accountImports = [
    "import { useUserAccount } from '@/features/account/hooks/use-user-account/use-user-account'",
    "import { useUserAvatarUpload } from '@/features/account/hooks/use-user-avatar-upload/use-user-avatar-upload'",
    "import { useUserProfileUpdate } from '@/features/account/hooks/use-user-profile-update/use-user-profile-update'",
    ...(secured
      ? [
          "import { useUserAccountDeletion } from '@/features/account/hooks/use-user-account-deletion/use-user-account-deletion'",
          "import { useUserSecurity } from '@/features/account/hooks/use-user-security/use-user-security'",
        ]
      : []),
  ]
  const accountProps = [
    `audience="${audience}"`,
    'avatarUpload={avatarUpload}',
    ...(secured
      ? [
          'deletion={accountDeletion}',
        ]
      : []),
    ...(multilingual
      ? [
          'locale={account.locale}',
        ]
      : []),
    ...(switcher
      ? [
          switcher.account,
        ]
      : []),
    ...(holdsPreferences
      ? [
          'notifications={<NotificationPreferences />}',
        ]
      : []),
    'onEndSession={account.signOut}',
    ...(secured
      ? [
          'onShownSectionChange={setAccountSection}',
        ]
      : []),
    'onUpdateProfile={updateProfile}',
    'outcome={account.outcome}',
    'profile={account.profile}',
    ...(secured
      ? [
          'security={security}',
        ]
      : []),
  ]

  return `import { useQueryClient } from '@tanstack/react-query'
${secured ? "import { useState } from 'react'\n" : ''}import { useTranslations } from 'use-intl'

import { ${icons.join(', ')} } from '@turystack/react-icons'

import { ApplicationShell, ${account}, usePathnameChange } from '${scope}/web-ui'
${secured ? `import type { UserAccountSettingsSectionId } from '${scope}/web-ui'\n` : ''}
import { getProfile } from '@/~sdk/profile/get-profile'
${[
  ...accountImports,
  ...noticeImports,
].join('\n')}
${switcher ? `${switcher.from}\n` : ''}import type { AppLayoutProps } from '@/layouts/app-layout/app-layout.types'
${listsPages ? "import { PAGE_PERMISSIONS } from '@/support/page-permissions/page-permissions.constants'\n" : ''}
export function AppLayout({ children, onNavigate, pathname }: AppLayoutProps) {
  const t = useTranslations('app')
  const queryClient = useQueryClient()
  const account = useUserAccount()
  const avatarUpload = useUserAvatarUpload()
  const updateProfile = useUserProfileUpdate()
${
  secured
    ? `  const accountDeletion = useUserAccountDeletion()
  const [accountSection, setAccountSection] = useState<UserAccountSettingsSectionId>()
  const security = useUserSecurity({
    readsSessions: accountSection === 'sessions',
  })
`
    : ''
}${switcher ? switcher.setup : ''}
  // This frame never unmounts: a role changed meanwhile shows on the next page.
  usePathnameChange(pathname, () => {
    void queryClient.prefetchQuery(getProfile.query())
  })

  return (
    <ApplicationShell
      account={
        <${account}
${accountProps.map((prop) => `          ${prop}`).join('\n')}
        />
      }
${holdsBell ? '      notifications={<NotificationBell />}\n' : ''}      onNavigate={onNavigate}
${namesCompany ? '      organization={account.profile?.organization}\n' : ''}${listsPages ? '      pagePermissions={PAGE_PERMISSIONS}\n' : ''}      pathname={pathname}
      rail={[
${renderRail(sections, pagePermissions)}
      ]}
${switcher ? `      switcher={${switcher.element}}\n` : ''}    >
      {children}
    </ApplicationShell>
  )
}
`
}

/**
 * The layout's contract: the navigation the route hands the shell, typed by
 * every address the rail leads to — so the route's \`navigate\` is checked
 * against the route tree, and a page joins the navigation by joining the
 * rail.
 */
function renderAppLayoutTypes(
  audience: string,
  features: Features,
  scope: string,
): string {
  const paths = railOf(audience, features).flatMap((section) =>
    section.pages.map((page) => `'${page.to}'`),
  )

  return `import type { ApplicationShellNavigation } from '${scope}/web-ui'

export type AppLayoutProps = ApplicationShellNavigation<${paths.join(' | ')}>
`
}

/**
 * The app's own frame, proved where it is the app's: its rail leads to its
 * pages, the rail names what the session acts for, and the account opens the
 * person's settings. What the shell does — landmarks, the page marked current,
 * a page out of reach, the pin, the language switch — is proved once,
 * beside the shell in \`packages/web-ui\`.
 */
function renderAppLayoutTest(
  audience: string,
  features: Features,
  baseLocale: SupportedLocale,
  scope: string,
  people: AppPeople | undefined,
): string {
  const pages = railOf(audience, features).flatMap((section) => section.pages)
  const pagePermissions = pagePermissionsOf(audience, features)
  const listsPages = Object.keys(pagePermissions).length > 0
  const railAddresses = pages
    .map((page) => page.to)
    .filter((address) => address in pagePermissions)
  const secured = isSecuredAudience(audience)
  const sessionsMock = secured
    ? `
const sessions = vi.fn()

answerWith(listSessions, sessions)
`
    : ''
  const sessionsTest = secured
    ? `
  it('reads the sessions only while their section is on screen', async () => {
    const user = userEvent.setup()

    sessions.mockResolvedValue({
      data: [],
      meta: {
        limit: 10,
        mode: 'page',
        page: 1,
        total_items: 0,
        total_pages: 0,
      },
    })
    mount([
      '${audience}:session.read',
    ])

    await user.click(
      await screen.findByRole('button', {
        name: /Ana Ribeiro/u,
      }),
    )
    await user.click(
      await screen.findByRole('menuitem', {
        name: messages.iam.account.${features.has('sign_in_password') ? 'security' : 'profile'}.label,
      }),
    )

    const dialog = await screen.findByRole('dialog')

${
  features.has('sign_in_password')
    ? `    await within(dialog).findByRole('button', {
      name: messages.iam.security.password.change,
    })
`
    : ''
}    expect(sessions).not.toHaveBeenCalled()

    await user.click(
      within(dialog).getByRole('button', {
        name: messages.iam.account.sessions.label,
      }),
    )

    await vi.waitFor(() => {
      expect(sessions).toHaveBeenCalledTimes(1)
    })
  })
`
    : ''
  const offerTest = listsPages
    ? `
  it.each([
${railAddresses
  .map((address) => {
    const label = pages.find((page) => page.to === address)?.label

    return `    [
      messages.app.${label},
      PAGE_PERMISSIONS['${address}'],
    ],`
  })
  .join('\n')}
  ] as const)('offers %s to who holds any one of its permissions, and to nobody else @permission-opens-page', (name, permissions) => {
    const opening = new Set<PermissionId>(permissions)

    function entry() {
      return screen.queryByRole('button', {
        name,
      })
    }

    for (const permission of EVERY_PERMISSION) {
      const { unmount } = mount([
        permission,
      ])

      expect(entry() !== null, permission).toBe(
        opening.has(permission),
      )
      unmount()
    }

    mount([])

    expect(entry()).toBeNull()
  })
`
    : ''
  const headsWithBrand =
    !hasCompany(features) ||
    isPlatformApp({
      audience,
      people,
    })
  const brandTest = hasCompany(features)
    ? `
  it('heads the rail with the brand, never the organization the session acts for', async () => {
    mount()

    await screen.findByRole('button', {
      name: /Ana Ribeiro/u,
    })
    expect(screen.getAllByText(brand.name).length).toBeGreaterThan(0)
    expect(screen.queryByText('@ribeiro-turismo')).toBeNull()
  })
`
    : `
  it('heads the rail with the brand', () => {
    mount()

    expect(screen.getAllByText(brand.name).length).toBeGreaterThan(0)
  })
`
  const scopeTest = headsWithBrand
    ? brandTest
    : `
  it('heads the rail with the company the session acts for, and its address', async () => {
    mount()

    expect((await screen.findAllByText('Ribeiro Turismo')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('@ribeiro-turismo').length).toBeGreaterThan(0)
  })
`
  const managementTest = switcherOf(audience)
    ? `
  it('manages the organization in the account settings, never from the rail’s head', async () => {
    const user = userEvent.setup()

    mount()

    await screen.findAllByText('@ribeiro-turismo')
    expect(
      screen.queryByRole('button', {
        name: /Ribeiro Turismo/u,
      }),
    ).toBeNull()

    await user.click(
      await screen.findByRole('button', {
        name: /Ana Ribeiro/u,
      }),
    )
    await user.click(
      await screen.findByRole('menuitem', {
        name: messages.iam.account.profile.label,
      }),
    )

    const dialog = await screen.findByRole('dialog')

    await user.click(
      await within(dialog).findByRole('button', {
        name: messages.iam.organization.title,
      }),
    )

    expect(
      await within(dialog).findByText(messages.iam.organization.description),
    ).toBeDefined()
  })
`
    : ''

  const [denial, permission] = hasCompany(features)
    ? [
        "'iam.membership_suspended', 'Membership suspended'",
        'console:member.read',
      ]
    : [
        "'iam.out_of_scope', 'Out of scope'",
        'backoffice:member.read',
      ]

  return `import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { ${listsPages ? 'type PermissionId, ' : ''}Protected } from '@turystack/react-ui'

${headsWithBrand ? `import { brand } from '${scope}/brand'\n\n` : ''}import { AppLayout } from './app-layout'
import { UserProfileProvider } from '@/features/account/components/user-profile-provider/user-profile-provider'
import messages from '@/i18n/${baseLocale}/index'
${listsPages ? "import { PAGE_PERMISSIONS } from '@/support/page-permissions/page-permissions.constants'\n" : ''}import { makeProfile } from '@/support/test/fixtures/profile'
import { answerWith } from '${scope}/web-ui/testing'
import { getProfile } from '@/~sdk/profile/get-profile'
${secured ? "import { listSessions } from '@/~sdk/session/list-sessions'\n" : ''}
const read = vi.fn()

answerWith(getProfile, read)
${sessionsMock}
${
  listsPages
    ? `// Every page's, and one every role holds that opens none.
const EVERY_PERMISSION: PermissionId[] = [
  ...Object.values(PAGE_PERMISSIONS).flat(),
  '${audience}:profile.read',
]

function mount(permissions = EVERY_PERMISSION) {
  const onNavigate = vi.fn()

`
    : `function mount() {
  const onNavigate = vi.fn()

`
}  read.mockResolvedValue(makeProfile())

  const view = renderWithProviders(
    <AppLayout
      onNavigate={onNavigate}
      pathname="/"
    >
      <span>the page</span>
    </AppLayout>,
${listsPages ? '    {\n      permissions,\n    },\n' : ''}  )

  return {
    container: view.container,
    onNavigate,
    unmount: view.unmount,
  }
}

describe('the app layout', () => {
  it('leads the rail to ${pages.length === 1 ? 'the home alone' : 'the home and every area its contract carries'}', () => {
    mount()
${pages
  .map(
    (page) => `
    expect(
      screen.getByRole('button', {
        name: messages.app.${page.label},
      }),
    ).toBeDefined()`,
  )
  .join('')}
    expect(
      within(screen.getByRole('main')).getByText('the page'),
    ).toBeDefined()
  })
${offerTest}${scopeTest}${managementTest}
  it('opens the person’s settings from the account menu', async () => {
    const user = userEvent.setup()

    mount()

    await user.click(
      await screen.findByRole('button', {
        name: /Ana Ribeiro/u,
      }),
    )
    await user.click(
      await screen.findByRole('menuitem', {
        name: messages.iam.account.profile.label,
      }),
    )

    expect(
      await within(await screen.findByRole('dialog')).findByText(
        messages.iam.account.profile.description,
      ),
    ).toBeDefined()
  })
${sessionsTest}
  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    await screen.findByRole('button', {
      name: /Ana Ribeiro/u,
    })

    expect(await axe(container)).toHaveNoViolations()
  })
})

let client: QueryClient | undefined

function Walk({ cacheTime = 0 }: { cacheTime?: number }) {
  client = useQueryClient()
  client.setQueryDefaults(getProfile.key(), {
    staleTime: cacheTime,
  })

  const [pathname, setPathname] = useState('/')

  function handleGo() {
    setPathname('/elsewhere')
  }

  return (
    <UserProfileProvider>
      <AppLayout
        onNavigate={vi.fn()}
        pathname={pathname}
      >
        <button
          onClick={handleGo}
          type="button"
        >
          go
        </button>
        <Protected
          fallback="denied"
          permissionIds={[
            '${permission}',
          ]}
        >
          allowed
        </Protected>
      </AppLayout>
    </UserProfileProvider>
  )
}

function leave() {
  return userEvent.click(
    screen.getByRole('button', {
      name: 'go',
    }),
  )
}

describe('the app layout, from one page to another', () => {
  beforeEach(() => {
    read.mockReset().mockResolvedValueOnce({
      ...makeProfile(),
      permissions: [
        '${permission}',
      ],
    })
  })

  it('reads the profile no second time while the cache holds', async () => {
    renderWithProviders(<Walk cacheTime={60_000} />)

    expect(await screen.findByText('allowed')).toBeDefined()

    await leave()

    expect(read).toHaveBeenCalledTimes(1)
  })

  it('shows the new role on the next page once the cache is past', async () => {
    read.mockResolvedValue(makeProfile())

    renderWithProviders(<Walk />)

    expect(await screen.findByText('allowed')).toBeDefined()

    await leave()

    expect(await screen.findByText('denied')).toBeDefined()
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('keeps what the person could do when the second read fails', async () => {
    read.mockRejectedValue(new Error('offline'))

    renderWithProviders(<Walk />)

    expect(await screen.findByText('allowed')).toBeDefined()

    await leave()
    await waitFor(() => {
      expect(client?.getQueryState(getProfile.key())?.error).toBeTruthy()
    })

    expect(read.mock.calls.length).toBeGreaterThan(1)
    expect(screen.getByText('allowed')).toBeDefined()
  })

  it('denies everything when the second read is refused', async () => {
    read.mockRejectedValue(
      apiFailure(403, ${denial}),
    )

    renderWithProviders(<Walk />)

    expect(await screen.findByText('allowed')).toBeDefined()

    await leave()

    expect(await screen.findByText('denied')).toBeDefined()
  })
})
`
}

/** The home: the welcome to the person signed in, and the page the product grows into. */
function renderHomeOverview(scope: string): string {
  return `import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { ${HOME_PAGE.icon}, LayoutGridIcon } from '@turystack/react-icons'
import { EmptyState, Flex, Loaded, Page, Unavailable } from '@turystack/react-ui'

import { ApplicationPageHeader, ApplicationReadFailure } from '${scope}/web-ui'

import { useGetProfile } from '@/~sdk/profile/get-profile'
import type { Profile } from '@/~sdk/types/profile'

function never() {
  return false
}

export function HomeOverview() {
  const t = useTranslations('iam.home')
  const tProfile = useTranslations('iam.profile')
  const outcome = useDataOutcome<Profile>({
    empty: never,
    query: useGetProfile(),
  })

  return (
    <Loaded
      deniedSection={
        outcome.status === 'denied' ? (
          <Unavailable
            reason={outcome.reason}
            title={tProfile('unavailable')}
          />
        ) : undefined
      }
      errorSection={
        outcome.status === 'error' ? (
          <ApplicationReadFailure
            error={outcome.error}
            onRetry={outcome.retry}
          />
        ) : undefined
      }
      outcome={outcome}
    >
      {(profile) => (
        <Flex
          align="stretch"
          direction="column"
          gap="lg"
        >
          <ApplicationPageHeader
            description={t('description')}
            icon={<${HOME_PAGE.icon} size={16} />}
            title={t('welcome', {
              name: profile.user.name,
            })}
          />
          <Page.Content>
            <EmptyState
              bordered="dashed"
              description={t('empty.description')}
              headingLevel={2}
              icon={<LayoutGridIcon size={20} />}
              title={t('empty.title')}
            />
          </Page.Content>
        </Flex>
      )}
    </Loaded>
  )
}
`
}

function renderHomeOverviewTest(
  baseLocale: string,
  features: Features,
  scope: string,
): string {
  const [denial, message] = hasCompany(features)
    ? [
        'membership_suspended',
        'Membership suspended',
      ]
    : [
        'out_of_scope',
        'Out of scope',
      ]

  return `import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { HomeOverview } from './home-overview'
import messages from '@/i18n/${baseLocale}/index'
import { answerWith } from '${scope}/web-ui/testing'
import { makeProfile } from '@/support/test/fixtures/profile'
import { getProfile } from '@/~sdk/profile/get-profile'

const read = vi.fn()

answerWith(getProfile, read)

describe('HomeOverview', () => {
  it('welcomes the person signed in, above the empty page the product grows into', async () => {
    read.mockResolvedValue(makeProfile())

    renderWithProviders(<HomeOverview />)

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Ana Ribeiro/u,
      }),
    ).toBeDefined()
    expect(screen.getByText(messages.iam.home.empty.title)).toBeDefined()
  })

  it('says why the profile is out of reach, with no retry @denial-visible', async () => {
    read.mockRejectedValue(
      apiFailure(403, 'iam.${denial}', '${message}'),
    )

    renderWithProviders(<HomeOverview />)

    expect(
      await screen.findByText(messages.iam.errors.${denial}),
    ).toBeDefined()
    expect(screen.getByText(messages.iam.profile.unavailable)).toBeDefined()
    expect(
      screen.queryByRole('button', {
        name: messages.app.actions.tryAgain,
      }),
    ).toBeNull()
  })

  it('says a failed read in its words, with a retry', async () => {
    read.mockRejectedValue(apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'))

    renderWithProviders(<HomeOverview />)

    expect(
      await screen.findByRole('button', {
        name: messages.app.actions.tryAgain,
      }),
    ).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(makeProfile())

    const { container } = renderWithProviders(<HomeOverview />)

    await screen.findByText(messages.iam.home.empty.title)

    expect(await axe(container)).toHaveNoViolations()
  })
})
`
}

/** The profile fixture's lines on the company the session acts for. */
const PROFILE_ORGANIZATION = (workspaces: boolean) => `    organization: {
      name: 'Ribeiro Turismo',
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
      slug: 'ribeiro-turismo',
      status: 'active',
${workspaces ? "      workspace_mode: 'single',\n" : ''}    },
`

/** The profile fixture's lines on the workspaces the session may act in. */
const PROFILE_WORKSPACES = `    workspace_id: null,
    workspaces: [
      {
        is_default: true,
        name: 'Vendas',
        slug: 'vendas',
        workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
      },
    ],
`

/**
 * A product app's screens around the shell of \`packages/web-ui\`: its own frame
 * (\`AppLayout\`, the rail and the brand's scope of this audience), the home
 * composed in its route, and the app's own profile fixture — typed by this
 * audience's SDK — for the specs that read the profile.
 */
export function generateAudienceScreens(
  context: ScreenContext,
): GeneratedFiles {
  const { audience, baseLocale, features, people, scope } = context
  const company = hasCompany(features)
  const workspaces = features.has('workspaces')

  return {
    'src/features/home/components/home-overview/home-overview.test.tsx':
      renderHomeOverviewTest(baseLocale, features, scope),
    'src/features/home/components/home-overview/home-overview.tsx':
      renderHomeOverview(scope),
    ...generatePagePermissionsFiles(audience, features),
    'src/layouts/app-layout/app-layout.test.tsx': renderAppLayoutTest(
      audience,
      features,
      baseLocale,
      scope,
      people,
    ),
    'src/layouts/app-layout/app-layout.tsx': renderAppLayout(
      audience,
      features,
      scope,
      context.locales.length > 1,
      people,
    ),
    'src/layouts/app-layout/app-layout.types.ts': renderAppLayoutTypes(
      audience,
      features,
      scope,
    ),
    'src/routes/_app.tsx': `import {
  createFileRoute,
  Outlet,
  useRouterState,
} from '@tanstack/react-router'

import { AppLayout } from '@/layouts/app-layout/app-layout'

export const Route = createFileRoute('/_app')({
  component: AppRoute,
})

function AppRoute() {
  const navigate = Route.useNavigate()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

  return (
    <AppLayout
      onNavigate={navigate}
      pathname={pathname}
    >
      <Outlet />
    </AppLayout>
  )
}
`,
    'src/routes/_app/index.tsx': `import { createFileRoute } from '@tanstack/react-router'

import { ApplicationPage } from '${scope}/web-ui'

import { HomeOverview } from '@/features/home/components/home-overview/home-overview'

export const Route = createFileRoute('/_app/')({
  component: HomeRoute,
})

function HomeRoute() {
  return (
    <ApplicationPage>
      <HomeOverview />
    </ApplicationPage>
  )
}
`,
    'src/support/test/fixtures/profile.ts': `import type { Profile } from '@/~sdk/types/profile'

/** The signed-in person, as this audience's profile read answers. */
export function makeProfile(
  overrides: Partial<Profile['user']> = {},
): Profile {
  return {
${company ? PROFILE_ORGANIZATION(workspaces) : ''}    permissions: [],
    role: {
      key: '${company ? 'owner' : 'operator'}',
      name: '${company ? 'Owner' : 'Operator'}',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    },
    user: {
      avatar_url: null,
${
  features.has('email')
    ? `      email: 'ana@acme.test',
      email_verified: true,
`
    : ''
}${features.has('sign_in_password') ? '      has_password: true,\n' : ''}      locale: '${baseLocale}',
      name: 'Ana Ribeiro',
${
  features.has('phone')
    ? `      phone: ${features.has('phone_required') ? "'+5511998877665'" : 'null'},
      phone_verified: ${features.has('phone_required') && features.has('phone_proof')},
`
    : ''
}${features.has('sign_in_social') ? '      social_identities: [],\n' : ''}      time_zone: 'UTC',
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
      ...overrides,
    },
${workspaces ? PROFILE_WORKSPACES : ''}  }
}
`,
  }
}
