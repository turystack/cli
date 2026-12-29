// turystack:file-if !company_invite_only
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { makeProfile } from '@/support/test/fixtures/profile'

import { OrganizationFounding } from './organization-founding'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { createOrganization } from '@/~sdk/organization/create-organization'
import { switchSession } from '@/~sdk/session/switch-session'
import messages from '@/i18n/__BASE_LOCALE__/index'

const move = vi.fn()
const create = vi.fn()

answerWith(createOrganization, create)

answerWith(switchSession, move)

const copy = messages.iam.organization
const ROTA = 'org_00UTbSCJ702uW0G0DigW4WMC'

function mount(
  permissions: PermissionId[] = [
    'console:organization.create',
  ],
) {
  const user = userEvent.setup()
  const view = renderWithProviders(<OrganizationFounding />, {
    permissions,
  })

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

describe('OrganizationFounding', () => {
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

  it('stays on screen, inert, without the permission @denial-visible', () => {
    mount([])

    expect(action(copy.create).getAttribute('aria-disabled')).toBe('true')
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
