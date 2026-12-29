import { screen, within } from '@testing-library/react'
// turystack:if content_inputs
import { beforeEach, describe, expect, it, vi } from 'vitest'
// turystack:else
import { describe, expect, it, vi } from 'vitest'
// turystack:end

import { renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { makePermission, makeRole } from '@/support/test/fixtures/platform'

import { RoleSheet } from './role-sheet'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listPermissions } from '@/~sdk/permission/list-permissions'
import { getRole } from '@/~sdk/role/get-role'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'backoffice:role.read',
]

const read = vi.fn()

answerWith(getRole, read)

answerWith(listPermissions, () =>
  Promise.resolve({
    data: [
      makePermission(),
    ],
  }),
)

const copy = messages.iam.roles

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
      <RoleSheet
        editing={false}
        kind="customer"
        onClose={vi.fn()}
        openedRoleId={undefined}
      />,
      {
        permissions: READ,
      },
    )

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows the role the address opens, read-only, with no action inside', async () => {
    read.mockResolvedValue(makeRole())
    renderWithProviders(
      <RoleSheet
        editing={false}
        kind="customer"
        onClose={vi.fn()}
        openedRoleId={makeRole().role_id}
      />,
      {
        permissions: READ,
      },
    )

    const dialog = await screen.findByRole('dialog')

    expect(await within(dialog).findByText('Atendimento')).toBeDefined()
    expect(within(dialog).queryByRole('textbox')).toBeNull()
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
        kind="customer"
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
    read.mockResolvedValue(makeRole())
    renderWithProviders(
      <RoleSheet
        editing
        kind="customer"
        onClose={vi.fn()}
        openedRoleId={makeRole().role_id}
      />,
      {
        permissions: READ,
      },
    )

    const dialog = await screen.findByRole('dialog')

    expect(within(dialog).getByText(copy.editTitle)).toBeDefined()
    expect(
      await within(dialog).findByRole('textbox', {
        name: copy.name,
      }),
    ).toBeDefined()
  })

  it('opens on a role still to be created', () => {
    renderWithProviders(
      <RoleSheet
        editing={false}
        kind="platform"
        onClose={vi.fn()}
        openedRoleId="new"
      />,
      {
        permissions: READ,
      },
    )

    expect(screen.getByText(copy.new)).toBeDefined()
  })
})
