// turystack:if !company_invite_only
import { screen, within } from '@testing-library/react'
// turystack:else
import { screen } from '@testing-library/react'
// turystack:end
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { makeProfile } from '@/support/test/fixtures/profile'

import { OrganizationManagement } from './organization-management'
import { answerWith } from '__SCOPE__/web-ui/testing'
// turystack:if !company_invite_only
import { createOrganization } from '@/~sdk/organization/create-organization'
// turystack:end
import { getOrganization } from '@/~sdk/organization/get-organization'
import { getOrganizationImpact } from '@/~sdk/organization/get-organization-impact'
// turystack:if !company_invite_only
import { switchSession } from '@/~sdk/session/switch-session'
// turystack:end
import messages from '@/i18n/__BASE_LOCALE__/index'

// turystack:if !company_invite_only
const move = vi.fn()
// turystack:end
const readOrganization = vi.fn()
const orgImpact = vi.fn()
// turystack:if !company_invite_only
const create = vi.fn()
// turystack:end

answerWith(getOrganizationImpact, orgImpact)

// turystack:if !company_invite_only
answerWith(createOrganization, create)

// turystack:end
// turystack:if !company_invite_only
answerWith(switchSession, move)

// turystack:end
answerWith(getOrganization, readOrganization)

const copy = messages.iam.organization
// turystack:if !company_invite_only
const ROTA = 'org_00UTbSCJ702uW0G0DigW4WMC'
// turystack:end
const EVERYTHING: PermissionId[] = [
  // turystack:if !company_invite_only
  'console:organization.create',
  // turystack:end
  'console:organization.delete',
  'console:organization.update',
]

function organization() {
  const current = makeProfile().organization

  if (!current) {
    throw new Error('the profile fixture acts for an organization')
  }

  return current
}

function mount(permissions: PermissionId[] = EVERYTHING) {
  const user = userEvent.setup()
  const view = renderWithProviders(
    <OrganizationManagement organization={organization()} />,
    {
      permissions,
    },
  )

  return {
    container: view.container,
    user,
  }
}

function action(name: string) {
  return screen.getByRole('button', {
    name,
  })
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  readOrganization.mockReturnValue(new Promise(() => undefined))
  orgImpact.mockReturnValue(new Promise(() => undefined))
})

describe('OrganizationManagement', () => {
  // turystack:if workspaces && !company_invite_only
  it('shows the organization’s name, address and workspaces, then creating one, then deleting it last', () => {
  // turystack:end
  // turystack:if !workspaces && !company_invite_only
  it('shows the organization’s name and address, then creating one, then deleting it last', () => {
  // turystack:end
  // turystack:if workspaces && company_invite_only
  it('shows the organization’s name, address and workspaces, then deleting it last', () => {
  // turystack:end
  // turystack:if !workspaces && company_invite_only
  it('shows the organization’s name and address, then deleting it last', () => {
  // turystack:end
    mount()

    expect(screen.getByText(organization().name)).toBeDefined()
    expect(screen.getByText(`@${organization().slug}`)).toBeDefined()
    // turystack:if workspaces
    expect(
      screen.getByText(copy.modes[organization().workspace_mode]),
    ).toBeDefined()
    // turystack:end

    const buttons = screen
      .getAllByRole('button')
      .map((button) => button.textContent)

    expect(buttons).toEqual([
      copy.edit,
      // turystack:if !company_invite_only
      copy.create,
      // turystack:end
      copy.delete,
    ])
  })

  it('keeps every action on screen, inert, without the permissions @denial-visible', () => {
    mount([])

    for (const name of [
      copy.edit,
      // turystack:if !company_invite_only
      copy.create,
      // turystack:end
      copy.delete,
    ]) {
      expect(action(name).getAttribute('aria-disabled'), name).toBe('true')
    }
  })

  it('opens the organization to edit it, in a dialog', async () => {
    const { user } = mount()

    await user.click(action(copy.edit))

    expect(
      await screen.findByRole('dialog', {
        name: copy.editTitle,
      }),
    ).toBeDefined()
  })

  // turystack:if !company_invite_only
  it('founds a new organization in a dialog, then moves the session into it', async () => {
    move.mockResolvedValue(makeProfile())
    create.mockResolvedValue({
      current: false,
      name: 'Rota Sul',
      organization_id: ROTA,
      role: {
        key: 'owner',
        name: 'Owner',
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
      },
      slug: 'rota-sul',
      // turystack:if workspaces
      workspace_mode: 'single',
      // turystack:end
    })

    const { user } = mount()

    await user.click(action(copy.create))

    const dialog = await screen.findByRole('dialog', {
      name: copy.newTitle,
    })

    await user.type(
      within(dialog).getByRole('textbox', {
        name: copy.name,
      }),
      'Rota Sul',
    )
    await user.click(
      within(dialog).getByRole('button', {
        name: copy.create,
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

  // turystack:end
  it('asks before deleting the organization, with what it reaches', async () => {
    const { user } = mount()

    await user.click(action(copy.delete))

    expect(await screen.findByRole('alertdialog')).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
