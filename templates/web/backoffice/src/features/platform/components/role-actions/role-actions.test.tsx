import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'
import { toast } from '@turystack/react-ui'

import { makeRole } from '@/support/test/fixtures/platform'

import { RoleActions } from './role-actions'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { deleteRole } from '@/~sdk/role/delete-role'
import messages from '@/i18n/__BASE_LOCALE__/index'

const remove = vi.fn()

answerWith(deleteRole, remove)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.roles

async function open(
  role = makeRole(),
  permissions: PermissionId[] = [
    'backoffice:role.update',
    'backoffice:role.delete',
  ],
) {
  const user = userEvent.setup()
  const onEdit = vi.fn()
  const onView = vi.fn()

  renderWithProviders(
    <RoleActions onEdit={onEdit} onView={onView} role={role} />,
    {
      permissions,
    },
  )
  await user.click(
    screen.getByRole('button', {
      name: messages.app.actions.optionsOf.replace('{name}', role.name),
    }),
  )

  return {
    onEdit,
    onView,
    user,
  }
}

describe('RoleActions', () => {
  it('opens with View details, then Edit, then Delete, each handed up', async () => {
    const { onEdit, onView, user } = await open()

    expect(
      (await screen.findAllByRole('menuitem')).map((item) => item.textContent),
    ).toEqual([
      messages.app.actions.viewDetails,
      copy.edit,
      copy.delete,
    ])

    await user.click(
      screen.getByRole('menuitem', {
        name: messages.app.actions.viewDetails,
      }),
    )

    expect(onView).toHaveBeenCalled()
    expect(onEdit).not.toHaveBeenCalled()
  })

  it('keeps Edit and Delete inert without their own permissions @denial-visible', async () => {
    await open(makeRole(), [])

    for (const name of [
      copy.edit,
      copy.delete,
    ]) {
      expect(
        (
          await screen.findByRole('menuitem', {
            name,
          })
        ).getAttribute('aria-disabled'),
      ).toBe('true')
    }
  })

  it('takes out what the state of the role rules out, and keeps inert what is above the reader @denial-visible', async () => {
    const shipped = {
      allowed: false,
      reason: 'iam.role_not_editable',
    }
    const above = {
      allowed: false,
      reason: 'iam.role_above_yours',
    }

    await open(
      makeRole({
        can: {
          delete: shipped,
          update: above,
        },
      }),
    )

    expect(
      (
        await screen.findByRole('menuitem', {
          name: copy.edit,
        })
      ).getAttribute('aria-disabled'),
    ).toBe('true')
    expect(
      screen.getByText(messages.iam.errors.role_above_yours),
    ).toBeDefined()
    expect(
      screen.queryByRole('menuitem', {
        name: copy.delete,
      }),
    ).toBeNull()
  })

  it('asks before deleting, keeps the dialog open with a role in use, and says when it is gone', async () => {
    remove.mockRejectedValueOnce(apiFailure(409, 'iam.role_in_use', 'In use'))
    remove.mockResolvedValueOnce(undefined)

    const { user } = await open()

    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.delete,
      }),
    )

    const dialog = await screen.findByRole('alertdialog')

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.delete,
      }),
    )

    expect(
      await within(dialog).findByText(messages.iam.errors.role_in_use),
    ).toBeDefined()

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.delete,
      }),
    )

    await vi.waitFor(() => {
      expect(toast.success).toHaveBeenCalled()
    })
  })
})
