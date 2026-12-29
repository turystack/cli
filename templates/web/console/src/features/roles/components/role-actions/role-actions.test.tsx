import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'
import { toast } from '@turystack/react-ui'

import { makeRole, refused } from '@/support/test/fixtures/organization'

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

async function confirmDelete(user: ReturnType<typeof userEvent.setup>) {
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

  return dialog
}

async function open(
  role = makeRole(),
  permissions: PermissionId[] = [
    'console:role.update',
    'console:role.delete',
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
  it('opens with View details, then Edit, then Delete', async () => {
    await open()

    expect(
      (await screen.findAllByRole('menuitem')).map((item) => item.textContent),
    ).toEqual([
      messages.app.actions.viewDetails,
      copy.edit,
      copy.delete,
    ])
  })

  it('hands the role up to be shown', async () => {
    const { onView, user } = await open()

    await user.click(
      await screen.findByRole('menuitem', {
        name: messages.app.actions.viewDetails,
      }),
    )

    expect(onView).toHaveBeenCalled()
  })

  it('hands the role up to be edited', async () => {
    const { onEdit, user } = await open()

    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.edit,
      }),
    )

    expect(onEdit).toHaveBeenCalled()
  })

  it('keeps the confirmation open with a role still in use', async () => {
    remove.mockRejectedValue(apiFailure(409, 'iam.role_in_use', 'In use'))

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
  })

  it('deletes the role after the confirmation, and says so', async () => {
    remove.mockResolvedValue(undefined)

    const { user } = await open()

    await confirmDelete(user)

    await vi.waitFor(() => {
      expect(toast.success).toHaveBeenCalled()
    })
  })

  it('keeps the confirmation open, and reports a delete that failed unexpectedly', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    remove.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    const { user } = await open()
    const dialog = await confirmDelete(user)

    expect(
      await within(dialog).findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
    expect(console.error).toHaveBeenCalled()
  })

  it('takes both actions of a shipped role off the menu @denial-visible', async () => {
    await open(
      makeRole({
        can: {
          delete: refused('iam.role_not_editable'),
          update: refused('iam.role_not_editable'),
        },
      }),
    )

    await screen.findByRole('menuitem', {
      name: messages.app.actions.viewDetails,
    })

    for (const name of [
      copy.edit,
      copy.delete,
    ]) {
      expect(
        screen.queryByRole('menuitem', {
          name,
        }),
      ).toBeNull()
    }
  })

  it('takes only the removal of a role in use off the menu @denial-visible', async () => {
    await open(
      makeRole({
        can: {
          delete: refused('iam.role_in_use'),
          update: {
            allowed: true,
            reason: null,
          },
        },
      }),
    )

    await screen.findByRole('menuitem', {
      name: copy.edit,
    })
    expect(
      screen.queryByRole('menuitem', {
        name: copy.delete,
      }),
    ).toBeNull()
  })

  it('keeps both actions of a role above the reader’s, inert, with the API’s reason @denial-visible', async () => {
    await open(
      makeRole({
        can: {
          delete: refused('iam.role_above_yours'),
          update: refused('iam.role_above_yours'),
        },
      }),
    )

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

    expect(
      screen.getAllByText(messages.iam.errors.role_above_yours).length,
    ).toBeGreaterThan(0)
  })

  it('keeps both actions inert without the permission @denial-visible', async () => {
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
})
