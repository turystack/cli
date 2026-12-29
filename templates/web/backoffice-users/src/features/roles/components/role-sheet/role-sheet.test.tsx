import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { type PermissionId, toast } from '@turystack/react-ui'

import { makeRole } from '@/support/test/fixtures/team'

import { RoleSheet } from './role-sheet'
// turystack:if content_inputs
import { applicationLocaleNames, applicationLocales } from '__SCOPE__/web-ui'
// turystack:end
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listPermissions } from '@/~sdk/permission/list-permissions'
import { createRole } from '@/~sdk/role/create-role'
import { getRole } from '@/~sdk/role/get-role'
import { NEW_ROLE } from '@/features/roles/support/roles/roles.constants'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'backoffice:role.read',
]

const read = vi.fn()

answerWith(getRole, read)

const create = vi.fn()

answerWith(listPermissions, () =>
  Promise.resolve({
    data: [
      {
        audience: 'backoffice',
        description: 'Invite a person to the team.',
        group: 'member',
        key: 'backoffice:member.invite',
        title: 'Invite people',
      },
    ],
  }),
)

answerWith(createRole, create)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.roles

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

// turystack:if content_inputs
// The language tabs measure themselves; jsdom has no ResizeObserver.
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      disconnect() {
        return undefined
      }

      observe() {
        return undefined
      }

      unobserve() {
        return undefined
      }
    },
  )
})

// turystack:end
describe('RoleSheet', () => {
  it('stays closed while the address opens no role', () => {
    renderWithProviders(
      <RoleSheet editing={false} onClose={vi.fn()} openedRoleId={undefined} />,
      {
        permissions: READ,
      },
    )

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens on a role still to be created', async () => {
    renderWithProviders(
      <RoleSheet editing={false} onClose={vi.fn()} openedRoleId={NEW_ROLE} />,
      {
        permissions: READ,
      },
    )

    expect(
      await within(await screen.findByRole('dialog')).findByText(copy.newTitle),
    ).toBeDefined()
    expect(read).not.toHaveBeenCalled()
  })

  it('shows the role the address opens, read-only, with no action inside', async () => {
    const role = makeRole({
      permissions: [
        'backoffice:member.invite',
      ],
    })

    read.mockResolvedValue(role)
    renderWithProviders(
      <RoleSheet
        editing={false}
        onClose={vi.fn()}
        openedRoleId={role.role_id}
      />,
      {
        permissions: [
          ...READ,
          'backoffice:role.update',
        ],
      },
    )

    const dialog = await screen.findByRole('dialog')

    expect(within(dialog).getByText(copy.detailTitle)).toBeDefined()
    expect(
      await within(dialog).findByText(
        messages.iam.shippedPermissions.backoffice.member.invite.title,
      ),
    ).toBeDefined()
    expect(within(dialog).queryByRole('textbox')).toBeNull()
    expect(within(dialog).queryByRole('checkbox')).toBeNull()
    expect(
      within(dialog).queryByRole('button', {
        name: copy.edit,
      }),
    ).toBeNull()
  })

  it('shows a shipped role an address asks to edit, with nothing to save @denial-visible', async () => {
    const refusal = {
      allowed: false,
      reason: 'iam.role_not_editable',
    }
    const role = makeRole({
      can: {
        delete: refusal,
        update: refusal,
      },
    })

    read.mockResolvedValue(role)
    renderWithProviders(
      <RoleSheet
        editing
        onClose={vi.fn()}
        openedRoleId={role.role_id}
      />,
      {
        permissions: READ,
      },
    )

    const dialog = await screen.findByRole('dialog')

    expect(await within(dialog).findByText(copy.detailTitle)).toBeDefined()
    expect(
      within(dialog).queryByRole('button', {
        name: copy.save,
      }),
    ).toBeNull()
  })

  it('edits the role the address opens in edit mode', async () => {
    const role = makeRole()

    read.mockResolvedValue(role)
    renderWithProviders(
      <RoleSheet editing onClose={vi.fn()} openedRoleId={role.role_id} />,
      {
        permissions: READ,
      },
    )

    const dialog = await screen.findByRole('dialog')

    expect(within(dialog).getByText(copy.editTitle)).toBeDefined()
    expect(await within(dialog).findByDisplayValue(role.name)).toBeDefined()
  })

  it('says a failed read in its words, with a retry', async () => {
    read.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )
    renderWithProviders(
      <RoleSheet
        editing={false}
        onClose={vi.fn()}
        openedRoleId="rol_00UTbRnXx02ycDK28bqmNXUm"
      />,
      {
        permissions: READ,
      },
    )

    expect(
      await within(await screen.findByRole('dialog')).findByRole('button', {
        name: messages.app.actions.tryAgain,
      }),
    ).toBeDefined()
  })

  it('creates the role, says so and closes', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

    create.mockResolvedValue(makeRole())
    renderWithProviders(
      <RoleSheet editing={false} onClose={onClose} openedRoleId={NEW_ROLE} />,
      {
        permissions: [
          ...READ,
          'backoffice:role.create',
        ],
      },
    )

    const dialog = await screen.findByRole('dialog')

    // turystack:if content_inputs
    for (const locale of applicationLocales) {
      await user.click(
        within(dialog).getByRole('tab', {
          name: applicationLocaleNames[locale],
        }),
      )
      await user.type(
        within(dialog).getByRole('textbox', {
          name: copy.name,
        }),
        'Support',
      )
    }
    // turystack:else
    await user.type(
      within(dialog).getByRole('textbox', {
        name: copy.name,
      }),
      'Support',
    )
    // turystack:end
    await user.click(
      await within(dialog).findByRole('checkbox', {
        name: (accessibleName) =>
          accessibleName.startsWith(
            messages.iam.shippedPermissions.backoffice.member.invite.title,
          ),
      }),
    )
    await user.click(
      within(dialog).getByRole('button', {
        name: copy.create,
      }),
    )

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1)
    })
    expect(toast.success).toHaveBeenCalled()
  })

  it('closes at once on Escape with nothing typed', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

    renderWithProviders(
      <RoleSheet editing={false} onClose={onClose} openedRoleId={NEW_ROLE} />,
      {
        permissions: READ,
      },
    )

    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1)
    })
  })
})
