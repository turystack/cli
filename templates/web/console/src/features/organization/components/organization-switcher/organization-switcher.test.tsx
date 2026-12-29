import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { type PermissionId, toast } from '@turystack/react-ui'

import { pageOf } from '@/support/test/fixtures/organization'
import { makeProfile } from '@/support/test/fixtures/profile'

import {
  OrganizationSwitcher,
  switcherGroups,
  switcherShown,
  switcherValue,
} from './organization-switcher'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listOrganizations } from '@/~sdk/organization/list-organizations'
import { getProfile } from '@/~sdk/profile/get-profile'
import { switchSession } from '@/~sdk/session/switch-session'
// turystack:if workspaces
import { switchWorkspace } from '@/~sdk/session/switch-workspace'
// turystack:end
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'console:organization.list',
]

const mine = vi.fn()
const move = vi.fn()
// turystack:if workspaces
const moveInside = vi.fn()
// turystack:end
const readProfile = vi.fn()

answerWith(listOrganizations, mine)

answerWith(switchSession, move)

// turystack:if workspaces
answerWith(switchWorkspace, moveInside)

// turystack:end
answerWith(getProfile, readProfile)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.switcher
const RIBEIRO = 'org_00UTbS6uO030GzsnP45TGzmy'
const ROTA = 'org_00UTbSCJ702uW0G0DigW4WMC'
// turystack:if workspaces
const VENDAS = 'wks_00UTbSSHa02u9JdR1lZSjsKO'
const LABELS = {
  organizations: 'Organizations',
  whole: 'Whole organization',
  workspaces: 'Workspaces',
}
// turystack:else
const LABELS = 'Organizations'
// turystack:end

function ownOrganization(organizationId: string, name: string, slug: string) {
  return {
    current: organizationId === RIBEIRO,
    name,
    organization_id: organizationId,
    role: {
      key: 'owner',
      name: 'Owner',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    },
    slug,
    // turystack:if workspaces
    workspace_mode: 'single' as const,
    // turystack:end
  }
}

const BOTH = [
  ownOrganization(RIBEIRO, 'Ribeiro Turismo', 'ribeiro-turismo'),
  ownOrganization(ROTA, 'Rota Sul', 'rota-sul'),
]

// turystack:if workspaces
/** A profile of an organization that works in more than one workspace. */
function multi(workspaceId: string | null = null) {
  const profile = makeProfile()

  return {
    ...profile,
    organization: profile.organization
      ? {
          ...profile.organization,
          workspace_mode: 'multi' as const,
        }
      : null,
    workspace_id: workspaceId,
  }
}

// turystack:end
async function open(
  permissions: PermissionId[] = [
    'console:organization.list',
    'console:session.switch',
    // turystack:if workspaces
    'console:session.switch_workspace',
    // turystack:end
  ],
) {
  const user = userEvent.setup()
  const view = renderWithProviders(<OrganizationSwitcher />, {
    permissions,
  })

  await user.click(
    await screen.findByRole('button', {
      name: copy.label,
    }),
  )

  return {
    container: view.container,
    user,
  }
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  readProfile.mockResolvedValue(makeProfile())
  mine.mockResolvedValue(pageOf(BOTH))
})

describe('switcherGroups and switcherValue', () => {
  it('lists the organizations only when there is more than one', () => {
    const profile = makeProfile()

    expect(switcherGroups(profile, BOTH, LABELS)[0]?.label).toBe(
      'Organizations',
    )
    expect(switcherGroups(profile, BOTH, LABELS)[0]?.options).toHaveLength(2)
    expect(switcherGroups(profile, BOTH, LABELS)[0]?.listed).toBe(true)

    const alone = switcherGroups(profile, BOTH.slice(0, 1), LABELS)

    expect(alone).toHaveLength(1)
    expect(alone[0]?.listed).toBe(false)
    expect(alone[0]?.options.map((option) => option.description)).toEqual([
      '@ribeiro-turismo',
    ])
  })

  // turystack:if workspaces
  it('lists the workspaces only where the organization works in several', () => {
    expect(switcherGroups(makeProfile(), BOTH, LABELS)).toHaveLength(1)

    const groups = switcherGroups(multi(VENDAS), BOTH, LABELS)

    expect(groups).toHaveLength(2)
    expect(groups[1]?.options.map((option) => option.name)).toEqual([
      'Whole organization',
      'Vendas',
    ])
    expect(groups[1]?.value).toBe(VENDAS)
  })

  // turystack:end
  it('is shown only when there is something to switch to, or no organization at all', () => {
    expect(switcherShown(makeProfile(), BOTH.slice(0, 1))).toBe(false)
    expect(switcherShown(makeProfile(), BOTH)).toBe(true)
    // turystack:if workspaces
    expect(switcherShown(multi(), BOTH.slice(0, 1))).toBe(true)
    // turystack:end

    const lost = {
      ...makeProfile(),
      organization: null,
    }

    expect(switcherShown(lost, BOTH.slice(0, 1))).toBe(true)
    expect(switcherShown(lost, [])).toBe(true)
  })

  // turystack:if workspaces
  it('names the scope on screen: the workspace, the whole organization, or the organization', () => {
  // turystack:else
  it('names the organization the session acts for, and none where it lost it', () => {
  // turystack:end
    expect(switcherValue(makeProfile())).toBe(RIBEIRO)
    // turystack:if workspaces
    expect(switcherValue(multi(VENDAS))).toBe(VENDAS)
    expect(switcherValue(multi())).toBe('whole-organization')
    // turystack:end
    expect(
      switcherValue({
        ...makeProfile(),
        organization: null,
      }),
    ).toBeNull()
    expect(
      switcherGroups(
        {
          ...makeProfile(),
          organization: null,
        },
        BOTH,
        LABELS,
      ),
    ).toEqual([
      {
        label: 'Organizations',
        listed: true,
        options: expect.arrayContaining([
          expect.objectContaining({
            id: ROTA,
          }),
        ]),
        value: null,
      },
    ])
  })
})

describe('OrganizationSwitcher', () => {
  it('shows nothing while the profile is on its way', () => {
    readProfile.mockReturnValue(new Promise(() => undefined))

    renderWithProviders(<OrganizationSwitcher />, {
      permissions: READ,
    })

    expect(screen.queryByRole('button')).toBeNull()
  })

  it('keeps the other organizations on screen, inert, for a person without the permission @denial-visible', async () => {
    await open([
      'console:organization.list',
    ])

    const other = await screen.findByRole('menuitemradio', {
      name: /Rota Sul/u,
    })

    expect(other.getAttribute('aria-disabled')).toBe('true')
  })

  it('moves the session to another organization, and says so', async () => {
    move.mockResolvedValue(makeProfile())

    const { user } = await open()

    await user.click(
      await screen.findByRole('menuitemradio', {
        name: /Rota Sul/u,
      }),
    )

    await vi.waitFor(() => {
      expect(move).toHaveBeenCalledWith({
        body: {
          organization_id: ROTA,
        },
      })
    })
    expect(toast.success).toHaveBeenCalled()
  })

  it('takes who lost the organization of the session to another of theirs', async () => {
    readProfile.mockResolvedValue({
      ...makeProfile(),
      organization: null,
    })
    move.mockResolvedValue(makeProfile())

    const { user } = await open()

    await user.click(
      await screen.findByRole('menuitemradio', {
        name: /Rota Sul/u,
      }),
    )

    await vi.waitFor(() => {
      expect(move).toHaveBeenCalledWith({
        body: {
          organization_id: ROTA,
        },
      })
    })
  })

  // turystack:if !company_invite_only
  it('offers to found an organization to who has none', async () => {
    readProfile.mockResolvedValue({
      ...makeProfile(),
      organization: null,
    })
    mine.mockResolvedValue(pageOf([]))

    renderWithProviders(<OrganizationSwitcher />, {
      permissions: [
        ...READ,
        'console:organization.create',
      ],
    })

    await userEvent.setup().click(
      await screen.findByRole('button', {
        name: messages.iam.organization.create,
      }),
    )

    expect(
      await screen.findByRole('dialog', {
        name: messages.iam.organization.newTitle,
      }),
    ).toBeDefined()
  })

  // turystack:else
  it('says to who has no organization that one is entered by invitation', async () => {
    readProfile.mockResolvedValue({
      ...makeProfile(),
      organization: null,
    })
    mine.mockResolvedValue(pageOf([]))

    renderWithProviders(<OrganizationSwitcher />, {
      permissions: READ,
    })

    expect(await screen.findByText(copy.byInvitation)).toBeDefined()
    expect(screen.queryByRole('button')).toBeNull()
  })

  // turystack:end
  // turystack:if workspaces
  it('moves the session into a workspace, and back to the whole organization', async () => {
    readProfile.mockResolvedValue(multi(VENDAS))
    moveInside.mockResolvedValue(multi())

    const { user } = await open()

    await user.click(
      await screen.findByRole('menuitemradio', {
        name: new RegExp(copy.wholeOrganization, 'u'),
      }),
    )

    await vi.waitFor(() => {
      expect(moveInside).toHaveBeenCalledWith({
        body: {
          workspace_id: null,
        },
      })
    })
  })

  // turystack:end
  it('says a move the API refused, in its words', async () => {
    move.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    const { user } = await open()

    await user.click(
      await screen.findByRole('menuitemradio', {
        name: /Rota Sul/u,
      }),
    )

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.notSwitched, {
        description: messages.access.errors.forbidden,
      })
    })
  })

  it('switches only: no create, edit or delete in its menu', async () => {
    // turystack:if workspaces
    readProfile.mockResolvedValue(multi(VENDAS))

    // turystack:end
    await open()
    await screen.findAllByRole('menuitemradio')

    expect(screen.queryAllByRole('menuitem')).toEqual([])
  })

  it('reports a move that failed unexpectedly, and says it', async () => {
    move.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    const { user } = await open()

    await user.click(
      await screen.findByRole('menuitemradio', {
        name: /Rota Sul/u,
      }),
    )

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.notSwitched, {
        description: messages.app.errors.service_unavailable,
      })
    })
  })

  it('has no accessibility violations while open @axe-clean', async () => {
    await open()
    await screen.findAllByRole('menuitemradio')

    expect(
      await axe(document.body, {
        rules: {
          region: {
            enabled: false,
          },
        },
      }),
    ).toHaveNoViolations()
  })
})
