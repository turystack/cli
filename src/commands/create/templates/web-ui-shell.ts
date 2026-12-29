import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { Features } from '../questions/features.js'
import { hasCompany } from './web-screens.js'

// turystack-proof:pattern-data — this file emits a package's source as text.

/**
 * The shell every product application of this repository sits in, written
 * once in `packages/web-ui` after the showcase's CRM shell and the owner's
 * decisions of roadmap 33: a hover rail headed by the project's mark and the
 * company the session acts for — its name with its `@address` under it,
 * nothing else, never a menu — with the toggle that keeps the rail open, the
 * app's own switcher above the first page when there is something to switch
 * to, and the app's pages grouped by area; beside it a header with no border
 * holding the account menu, in every app. Managing the organization lives in
 * the account's settings, not here. The page sits in the wide gutter of the
 * shell. Each app's `AppLayout` composes it with what is its own (its rail,
 * its switcher, its account), so no two apps keep the same frame twice.
 */
function renderApplicationShell(
  scope: string,
  company: boolean,
  notices: boolean,
): string {
  return `import { brand } from '${scope}/brand'
import { PanelLeftIcon } from '@turystack/react-icons'
import {
  Image,
  Layout,
  Toggle,
  Typography,
  Unavailable,
  usePermissions,
  useSidebar,
} from '@turystack/react-ui'
import { useTranslations } from 'use-intl'

import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import {
  isCurrentPage,
  offeredSections,
  permissionsOfPage,
} from '@/layouts/application-shell/application-shell.utils.js'
import type {
  ApplicationShellPageDeniedProps,
  ApplicationShellProps,
  ApplicationShellRailPageProps,
} from '@/layouts/application-shell/application-shell.types.js'
import { ApplicationLoading } from '@/ui/application-loading/application-loading.js'
import { ApplicationPage } from '@/ui/application-page/application-page.js'

const MAIN_ID = 'main-content'

const Sidebar = Layout.Sidebar

function ApplicationShellRailPage<TPath extends string>({
  active,
  icon,
  label,
  onSelect,
  to,
}: ApplicationShellRailPageProps<TPath>) {
  function handleClick() {
    onSelect(to)
  }

  return (
    <Sidebar.Menu.Item>
      <Sidebar.Menu.Button
        isActive={active}
        onClick={handleClick}
        tooltip={label}
      >
        {icon}
        <Typography
          noWrap
          size="sm"
          variant="inherit"
          weight="inherit"
        >
          {label}
        </Typography>
      </Sidebar.Menu.Button>
    </Sidebar.Menu.Item>
  )
}

/** What an address typed by hand shows to who holds none of the page's permissions. */
function ApplicationShellPageDenied({
  permissions,
}: ApplicationShellPageDeniedProps) {
  const { reason } = usePermissionReason(permissions)

  return (
    <ApplicationPage>
      <Unavailable
        headingLevel={1}
        reason={reason}
      />
    </ApplicationPage>
  )
}

/**
 * The toggle in the brand row, the panel mark of the reference: open, the
 * rail stays beside the page; closed, it is icons that open over the page on
 * hover.
 */
function ApplicationShellToggle() {
  const t = useTranslations('app.nav')
  const { open, setOpen } = useSidebar()

  return (
    <Toggle
      ariaLabel={open ? t('collapse') : t('expand')}
      onChange={setOpen}
      pressed={open}
      size="sm"
    >
      <PanelLeftIcon size={16} />
    </Toggle>
  )
}

/**
 * The frame every page of a product application sits in: the rail headed by
${
  company
    ? ` * the project's mark and the company the session acts for — its name, and
 * its address as the one fact under it (the product's name before the
 * profile arrives), plain text that opens nothing — the app's switcher above`
    : ` * the project's mark and the product's name, the app's switcher above`
}
 * the first page, and the app's pages, grouped by area; a header with no
 * border and the account menu at its end; the page beside the rail, under
 * the header, in the shell's wide gutter. A pick in the rail is handed to
 * the route, which navigates. A page, and its entry in the rail, exist for
 * who holds any one of its permissions, and for nobody else.
 */
export function ApplicationShell<TPath extends string>({
  account,
  children,
${notices ? '  notifications,\n' : ''}  onNavigate,
${company ? '  organization,\n' : ''}  pagePermissions,
  pathname,
  rail,
  switcher,
}: ApplicationShellProps<TPath>) {
  const t = useTranslations('app')
${
  company
    ? `  const name = organization ? organization.name : brand.name
  const fact = organization ? \`@\${organization.slug}\` : undefined
`
    : ''
}  const { can, loading } = usePermissions()
  const sections = offeredSections(rail, can)
  const permissions = permissionsOfPage(pathname, pagePermissions)
  const isOffered = can(permissions, 'any')
  const isDenied = !isOffered && !loading
  const isPending = !isOffered && loading

  function handleSelect(to: TPath) {
    void onNavigate({
      to,
    })
  }

  return (
    <Sidebar.Provider width="md">
      <Sidebar collapsible="hover">
        <Sidebar.Header>
          <Sidebar.Brand
            action={
              <Sidebar.Expanded>
                <ApplicationShellToggle />
              </Sidebar.Expanded>
            }
            logo={
              <Image
                alt=""
                loading="eager"
                ratio="square"
                rounded="none"
                src={brand.assets.mark}
              />
            }
${company ? '            subtitle={fact}\n' : ''}          >
            {${company ? 'name' : 'brand.name'}}
          </Sidebar.Brand>
          {switcher}
        </Sidebar.Header>
        <Sidebar.Content>
          {sections.map((section) => (
            <Sidebar.Group key={section.pages[0]?.to}>
              {section.label ? (
                <Sidebar.Group.Label>{section.label}</Sidebar.Group.Label>
              ) : null}
              <Sidebar.Group.Content>
                <Sidebar.Menu>
                  {section.pages.map(({ icon, label, to }) => (
                    <ApplicationShellRailPage
                      active={isCurrentPage(pathname, to)}
                      icon={icon}
                      key={to}
                      label={label}
                      onSelect={handleSelect}
                      to={to}
                    />
                  ))}
                </Sidebar.Menu>
              </Sidebar.Group.Content>
            </Sidebar.Group>
          ))}
        </Sidebar.Content>
      </Sidebar>
      <Layout
        padding="lg"
        skipLinks={[
          {
            href: \`#\${MAIN_ID}\`,
            label: t('skipToContent'),
          },
        ]}
      >
        <Layout.Header
          rightSection={${
            notices
              ? `
            <>
              {notifications}
              {account}
            </>
          `
              : 'account'
          }}
          size="md"
        />
        <Layout.Main id={MAIN_ID}>
          {isOffered && children}
          {isDenied && <ApplicationShellPageDenied permissions={permissions} />}
          {isPending && (
            <ApplicationPage>
              <ApplicationLoading />
            </ApplicationPage>
          )}
        </Layout.Main>
      </Layout>
    </Sidebar.Provider>
  )
}
`
}

const SHELL_ORGANIZATION_TYPE = `/** The company the session acts for, as the profile carries it. */
export type ApplicationShellOrganization = Pick<
  NonNullable<UserProfile['organization']>,
  'name' | 'slug'
>

`

const SHELL_ORGANIZATION_PROP = `    /**
     * The company that heads the rail — its name, its address under it; the
     * product's name while the profile is on its way or acts for none.
     */
    organization?: ApplicationShellOrganization | null
`

/**
 * The shell's contract: what the route hands an app's layout, and what the
 * layout adds of its own. `TPath` is every address the app's rail leads to,
 * so the route's `navigate` is checked against its route tree.
 */
function renderApplicationShellTypes(
  company: boolean,
  notices: boolean,
): string {
  return `import type { PermissionId } from '@turystack/react-ui'
import type { ReactNode } from 'react'

${company ? "import type { UserProfile } from '@/register.js'\n\n" : ''}/**
 * What the route hands an app's layout: the page, the address on screen and
 * the router's own \`navigate\`, called with one of the addresses the app's
 * rail leads to (\`TPath\`) — so a page joins the navigation by joining the
 * rail, and the route tree checks it.
 */
export type ApplicationShellNavigation<TPath extends string> = {
  /** The page: one or more \`Layout.Content\`. */
  children: ReactNode
  /** The person picked a page: the route's \`navigate\`, which goes there. */
  onNavigate: (options: { to: TPath }) => unknown
  /** The address on screen, which the rail marks as current. */
  pathname: string
}

/** One page the rail leads to. */
export type ApplicationShellRailPage<TPath extends string> = {
  /** A \`@turystack/react-icons\` icon, at 16. */
  icon: ReactNode
  label: string
  /** The page's list: its entry exists for who holds any one of them; without it, for everyone. */
  permissions?: readonly PermissionId[]
  to: TPath
}

/** The permissions of every section and action of each page, by its address (\`/users/$userId\`). */
export type ApplicationShellPagePermissions = Readonly<
  Record<string, readonly PermissionId[]>
>

/** A group of the rail: the first, untitled, holds the home. */
export type ApplicationShellRailSection<TPath extends string> = {
  label?: string
  pages: ApplicationShellRailPage<TPath>[]
}

${company ? SHELL_ORGANIZATION_TYPE : ''}export type ApplicationShellProps<TPath extends string> =
  ApplicationShellNavigation<TPath> & {
    /** Who is signed in, their settings and the way out: the app's account menu, at the end of the header. */
    account: ReactNode
${notices ? "    /** The bell of the person's notices, before the account; none by default. */\n    notifications?: ReactNode\n" : ''}${company ? SHELL_ORGANIZATION_PROP : ''}    /** The app's list of pages: one the session holds no permission of shows why, in its place; without it every page opens. */
    pagePermissions?: ApplicationShellPagePermissions
    /** The app's pages, grouped by area. */
    rail: ApplicationShellRailSection<TPath>[]
    /** The app's own switcher, above the first page, only when there is something to switch to; none by default. */
    switcher?: ReactNode
  }

export type ApplicationShellRailPageProps<TPath extends string> =
  Omit<ApplicationShellRailPage<TPath>, 'permissions'> & {
    active: boolean
    onSelect: (to: TPath) => void
  }

export type ApplicationShellPageDeniedProps = {
  permissions: PermissionId[]
}
`
}

/** Which rail page the address on screen is — the home only at the root, any other at or under its path — and which pages the session is offered. */
const SHELL_UTILS = `import type { PermissionId, PermissionsContextValue } from '@turystack/react-ui'

import type {
  ApplicationShellPagePermissions,
  ApplicationShellRailSection,
} from '@/layouts/application-shell/application-shell.types.js'

export function isCurrentPage(pathname: string, to: string): boolean {
  if (to === '/') {
    return pathname === '/'
  }

  const under = pathname.startsWith(\`\${to}/\`)

  return pathname === to || under
}

/** The rail for who holds what \`can\` answers: a page none of whose permissions is held goes, and a group left empty with it. */
export function offeredSections<TPath extends string>(
  rail: ApplicationShellRailSection<TPath>[],
  can: PermissionsContextValue['can'],
): ApplicationShellRailSection<TPath>[] {
  return rail
    .map((section) => ({
      ...section,
      pages: section.pages.filter(({ permissions = [] }) =>
        can([...permissions], 'any'),
      ),
    }))
    .filter((section) => section.pages.length > 0)
}

/** The list of the page an address belongs to, the longest one it starts with; none for a page every session opens. */
export function permissionsOfPage(
  pathname: string,
  pagePermissions: ApplicationShellPagePermissions = {},
): PermissionId[] {
  const path = pathname.split('/')
  const [page] = Object.entries(pagePermissions)
    .map(([address, permissions]) => ({
      permissions,
      segments: address.split('/'),
    }))
    .filter(({ segments }) =>
      segments.every((segment, index) =>
        segment.startsWith('$') ? Boolean(path[index]) : segment === path[index],
      ),
    )
    .sort((left, right) => right.segments.length - left.segments.length)

  return [...(page?.permissions ?? [])]
}
`

const SHELL_UTILS_TEST = `import { describe, expect, it } from 'vitest'

import type { ApplicationShellRailSection } from '@/layouts/application-shell/application-shell.types.js'
import {
  isCurrentPage,
  offeredSections,
  permissionsOfPage,
} from '@/layouts/application-shell/application-shell.utils.js'

const RAIL: ApplicationShellRailSection<'/' | '/roles'>[] = [
  {
    pages: [
      {
        icon: null,
        label: 'Home',
        to: '/',
      },
    ],
  },
  {
    label: 'Management',
    pages: [
      {
        icon: null,
        label: 'Roles',
        permissions: [
          'app:role.read',
          'app:role.create',
        ],
        to: '/roles',
      },
    ],
  },
]

const PAGES = {
  '/users': [
    'app:user.read',
    'app:user.create',
  ],
  '/users/$userId': [
    'app:user.read',
  ],
}

function holding(...held: string[]) {
  return (permissions: string[]) =>
    permissions.length === 0 ||
    permissions.some((permission) => held.includes(permission))
}

describe('offeredSections', () => {
  it('keeps a page for who holds any one of its permissions', () => {
    expect(offeredSections(RAIL, holding('app:role.create'))).toEqual(RAIL)
  })

  it('takes away a page none of whose permissions is held, and the group left empty', () => {
    expect(offeredSections(RAIL, holding())).toEqual([
      RAIL[0],
    ])
  })
})

describe('permissionsOfPage', () => {
  it('answers the list of the page an address belongs to, its own before the one above it', () => {
    expect(permissionsOfPage('/users', PAGES)).toEqual(PAGES['/users'])
    expect(permissionsOfPage('/users/usr_1', PAGES)).toEqual(
      PAGES['/users/$userId'],
    )
  })

  it('asks for nothing on a page out of the list', () => {
    expect(permissionsOfPage('/', PAGES)).toEqual([])
    expect(permissionsOfPage('/usersettings', PAGES)).toEqual([])
    expect(permissionsOfPage('/users')).toEqual([])
  })
})

describe('isCurrentPage', () => {
  it('marks the home only at the root', () => {
    expect(isCurrentPage('/', '/')).toBe(true)
    expect(isCurrentPage('/members', '/')).toBe(false)
  })

  it('marks a page at its path and under it, never a sibling that shares its start', () => {
    expect(isCurrentPage('/people', '/people')).toBe(true)
    expect(isCurrentPage('/people/01930f4e', '/people')).toBe(true)
    expect(isCurrentPage('/peoples', '/people')).toBe(false)
  })
})
`

const COMPANY_HEAD_CASES = `  it('heads the rail with the company and its address, above the switcher, beside a header with the account', () => {
    mount()

    const header = screen.getByRole('banner')

    expect(screen.getByText('Ribeiro Turismo')).toBeDefined()
    expect(screen.getByText('@ribeiro-turismo')).toBeDefined()
    expect(screen.getByText('the switcher')).toBeDefined()
    expect(within(header).getByText('the account menu')).toBeDefined()
    expect(within(screen.getByRole('main')).getByText('the page')).toBeDefined()
  })

  it('heads the rail with the product while there is no company to name', () => {
    mount([], null)

    expect(screen.getByText(brand.name)).toBeDefined()
    expect(screen.queryByText('@ribeiro-turismo')).toBeNull()
  })

  it('heads the rail with the name and the address as plain text, never a menu', () => {
    mount()

    expect(screen.getByText('Ribeiro Turismo')).toBeDefined()
    expect(
      screen.queryByRole('button', {
        name: /Ribeiro Turismo/u,
      }),
    ).toBeNull()
    expect(screen.queryByRole('menu')).toBeNull()
  })

`

const BRAND_HEAD_CASE = `  it('heads the rail with the product, above the switcher, beside a header with the account', () => {
    mount()

    const header = screen.getByRole('banner')

    expect(screen.getByText(brand.name)).toBeDefined()
    expect(screen.getByText('the switcher')).toBeDefined()
    expect(within(header).getByText('the account menu')).toBeDefined()
    expect(within(screen.getByRole('main')).getByText('the page')).toBeDefined()
  })

`

const BELL_CASE = `  it('holds the bell in the header, beside the account', () => {
    mount()

    expect(
      within(screen.getByRole('banner')).getByText('the bell'),
    ).toBeDefined()
  })

`

/**
 * The shell's spec: the landmarks and what sits where, the mark and the
 * company heading the rail — plain text, no menu — the switcher above the
 * first page, the rail marking the page on screen and handing a pick up, a
 * page offered to who holds one of its permissions, and the toggle.
 */
function renderShellTest(
  scope: string,
  company: boolean,
  notices: boolean,
): string {
  const group = company ? 'organizationGroup' : 'platformGroup'
  const page = company ? 'members' : 'team'
  const permission = company ? 'console:member.read' : 'backoffice:member.read'

  return `import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HomeIcon, UsersIcon } from '@turystack/react-icons'
import { type PermissionId, ProtectedProvider } from '@turystack/react-ui'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'

import { brand } from '${scope}/brand'

import { ApplicationShell } from '@/layouts/application-shell/application-shell.js'
${company ? "import type { ApplicationShellOrganization } from '@/layouts/application-shell/application-shell.types.js'\n" : ''}import { messages } from '@/support/test/messages.js'

type ShellPath = '/' | '/members'

const MEMBERS_PERMISSIONS: PermissionId[] = [
  '${permission}',
  '${permission.replace('read', 'invite')}',
]

${
  company
    ? `const RIBEIRO: ApplicationShellOrganization = {
  name: 'Ribeiro Turismo',
  slug: 'ribeiro-turismo',
}

function mount(
  permissions: PermissionId[] = [],
  organization: ApplicationShellOrganization | null = RIBEIRO,
  pathname = '/',
  loading = false,
) {
`
    : `function mount(
  permissions: PermissionId[] = [],
  pathname = '/',
  loading = false,
) {
`
}  const onNavigate = vi.fn()
  const view = renderWithProviders(
    <ProtectedProvider loading={loading} permissions={permissions}>
    <ApplicationShell<ShellPath>
      account={<span>the account menu</span>}
${notices ? '      notifications={<span>the bell</span>}\n' : ''}      onNavigate={onNavigate}
${company ? '      organization={organization}\n' : ''}      pagePermissions={{
        '/members': MEMBERS_PERMISSIONS,
      }}
      pathname={pathname}
      rail={[
        {
          pages: [
            {
              icon: <HomeIcon size={16} />,
              label: messages.app.nav.home,
              to: '/',
            },
          ],
        },
        {
          label: messages.app.nav.${group},
          pages: [
            {
              icon: <UsersIcon size={16} />,
              label: messages.app.nav.${page},
              permissions: MEMBERS_PERMISSIONS,
              to: '/members',
            },
          ],
        },
      ]}
      switcher={<span>the switcher</span>}
    >
      <span>the page</span>
    </ApplicationShell>
    </ProtectedProvider>,
  )

  return {
    container: view.container,
    onNavigate,
  }
}

function railPage(name: string) {
  return screen.getByRole('button', {
    name,
  })
}

describe('ApplicationShell', () => {
${company ? COMPANY_HEAD_CASES : BRAND_HEAD_CASE}${notices ? BELL_CASE : ''}  it('marks the page on screen in the rail, and hands a pick up to the route', async () => {
    const user = userEvent.setup()
    const { onNavigate } = mount()
    const page = railPage(messages.app.nav.home)

    expect(page.getAttribute('data-active')).toBe('true')

    await user.click(page)

    expect(onNavigate).toHaveBeenCalledWith({
      to: '/',
    })
  })

  it('offers a page to nobody who holds none of its permissions, nor the group left empty', () => {
    mount()

    expect(
      screen.queryByRole('button', {
        name: messages.app.nav.${page},
      }),
    ).toBeNull()
    expect(screen.queryByText(messages.app.nav.${group})).toBeNull()
    expect(railPage(messages.app.nav.home)).toBeDefined()
  })

  it.each(MEMBERS_PERMISSIONS)('offers the page to who holds only %s, and opens it @permission-opens-page', async (permission) => {
    const user = userEvent.setup()
    const { onNavigate } = mount([
      permission,
    ]${company ? ', undefined' : ''}, '/members')

    expect(screen.getByText('the page')).toBeDefined()

    await user.click(railPage(messages.app.nav.${page}))

    expect(onNavigate).toHaveBeenCalledWith({
      to: '/members',
    })
  })

  it('answers the address of a page out of reach with the reason, in its place @denial-visible', () => {
    mount([]${company ? ', undefined' : ''}, '/members')

    expect(screen.queryByText('the page')).toBeNull()
    expect(
      within(screen.getByRole('main')).getByRole('heading', {
        level: 1,
      }),
    ).toBeDefined()
  })

  it('waits in the place of the page while the permissions are on their way', () => {
    mount([]${company ? ', undefined' : ''}, '/members', true)

    expect(screen.queryByText('the page')).toBeNull()
    expect(
      within(screen.getByRole('main')).getByTestId('loaded-pending'),
    ).toBeDefined()
  })

  it('collapses the rail from the toggle in the brand row, and expands it back', async () => {
    const user = userEvent.setup()

    mount()

    await user.click(
      screen.getByRole('button', {
        name: messages.app.nav.collapse,
      }),
    )

    expect(
      await screen.findByRole('button', {
        name: messages.app.nav.expand,
      }),
    ).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
`
}

/** The shell's folder in `packages/web-ui`: the component, its contract, its rule, their specs. */
export function generateApplicationShellFiles(
  scope: string,
  features: Features,
): GeneratedFiles {
  const company = hasCompany(features)
  const notices = features.has('notice_in_app')

  return {
    'src/layouts/application-shell/application-shell.test.tsx': renderShellTest(
      scope,
      company,
      notices,
    ),
    'src/layouts/application-shell/application-shell.tsx':
      renderApplicationShell(scope, company, notices),
    'src/layouts/application-shell/application-shell.types.ts':
      renderApplicationShellTypes(company, notices),
    'src/layouts/application-shell/application-shell.utils.test.ts':
      SHELL_UTILS_TEST,
    'src/layouts/application-shell/application-shell.utils.ts': SHELL_UTILS,
    'src/layouts/application-shell/index.ts': `export * from '@/layouts/application-shell/application-shell.js'
export type * from '@/layouts/application-shell/application-shell.types.js'
export * from '@/layouts/application-shell/application-shell.utils.js'
`,
  }
}
