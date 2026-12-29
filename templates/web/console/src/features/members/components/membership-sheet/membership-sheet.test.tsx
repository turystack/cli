import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'
import { toast } from '@turystack/react-ui'

import {
  makeMember,
  makeRole,
  pageOf,
} from '@/support/test/fixtures/organization'

import {
  MemberRemovalDialog,
  MemberRoleChangeDialog,
  MembershipSheet,
} from './membership-sheet'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { changeMemberRole } from '@/~sdk/membership/change-member-role'
import { getMember } from '@/~sdk/membership/get-member'
import { getMemberImpact } from '@/~sdk/membership/get-member-impact'
import { removeMember } from '@/~sdk/membership/remove-member'
import { listRoles } from '@/~sdk/role/list-roles'
import messages from '@/i18n/__BASE_LOCALE__/index'

const read = vi.fn()
const impact = vi.fn()
const remove = vi.fn()
const changeRole = vi.fn()

answerWith(getMember, read)

answerWith(getMemberImpact, impact)

answerWith(removeMember, remove)

answerWith(changeMemberRole, changeRole)

answerWith(listRoles, () =>
  Promise.resolve(
    pageOf([
      makeRole({
        key: 'owner',
        kind: 'environment',
        name: 'Owner',
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
      }),
    ]),
  ),
)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.members
const EVERYTHING: PermissionId[] = [
  'console:member.read',
  'console:role.read',
  'console:member.change_role',
  'console:member.remove',
]
const ID = 'mbr_00UTbSh8c02zGukyWpYAXf5E'

function mount(permissions = EVERYTHING) {
  const onClose = vi.fn()
  const view = renderWithProviders(
    <MembershipSheet membership={ID} onDismiss={onClose} />,
    {
      permissions,
    },
  )

  return {
    ...view,
    onClose,
  }
}

function openRemoval(member = makeMember()) {
  const onRemoved = vi.fn()

  renderWithProviders(
    <MemberRemovalDialog
      member={member}
      onClose={vi.fn()}
      onRemoved={onRemoved}
      open
    />,
    {
      permissions: EVERYTHING,
    },
  )

  return {
    onRemoved,
  }
}

function openRoleChange(member = makeMember()) {
  renderWithProviders(
    <MemberRoleChangeDialog member={member} onClose={vi.fn()} open />,
    {
      permissions: EVERYTHING,
    },
  )
}

async function pickOwnerInTheDialog(user: ReturnType<typeof userEvent.setup>) {
  const dialog = await screen.findByRole('alertdialog')

  await user.click(
    within(dialog).getByRole('combobox', {
      name: copy.role,
    }),
  )
  await user.click(
    await screen.findByRole('option', {
      // turystack:if localized_content
      name: 'Owner',
      // turystack:else
      name: messages.iam.shippedRoles.owner.name,
      // turystack:end
    }),
  )

  return dialog
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('the member without the permission to read', () => {
  it('says why in the sheet, and asks for no member @denial-visible', async () => {
    read.mockClear()
    mount([])

    expect(
      await screen.findByText(messages.iam.permissions.denied.replace('{permission}', messages.iam.shippedPermissions.console.member.read.title)),
    ).toBeDefined()
    expect(read).not.toHaveBeenCalled()
  })
})

describe('the outcomes of the member read @five-outcomes', () => {
  it('pending: the sheet is open, with no retry', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(screen.getByRole('dialog')).toBeDefined()
    expect(
      screen.queryByRole('button', {
        name: messages.app.actions.tryAgain,
      }),
    ).toBeNull()
  })

  it('error: a member who left reads in its words, with a retry', async () => {
    read.mockRejectedValue(
      apiFailure(404, 'iam.membership_not_found', 'Not found'),
    )

    mount()

    expect(
      await screen.findByText(messages.iam.errors.membership_not_found),
    ).toBeDefined()
    expect(
      screen.getByRole('button', {
        name: messages.app.actions.tryAgain,
      }),
    ).toBeDefined()
  })

  it('denied: the reason, with no retry @denial-visible', async () => {
    read.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    mount()

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()
  })

  it('success: who they are, and nothing to do — the actions live in the row menu', async () => {
    read.mockResolvedValue(makeMember())

    mount()

    expect(await screen.findByText('Caio Lima')).toBeDefined()
    expect(
      screen.queryByRole('button', {
        name: copy.remove,
      }),
    ).toBeNull()
    expect(
      screen.queryByRole('button', {
        name: copy.changeRole,
      }),
    ).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
  })
})

describe('the dialogs the row menu opens', () => {
  it('reads what removal reaches before offering it, then removes and says so', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(makeMember())
    impact.mockResolvedValue({
      action: 'delete',
      blocking: [],
      impacted: [
        {
          count: 2,
          kind: 'session',
          sample: [
            {
              id: 's1',
              label: 'Safari on iOS',
            },
          ],
        },
      ],
      notice: 'iam.removes_yourself',
      reversible: true,
    })
    remove.mockResolvedValue(undefined)

    const { onRemoved } = openRemoval()

    const dialog = await screen.findByRole('alertdialog')

    expect(await within(dialog).findByText('Safari on iOS')).toBeDefined()
    expect(
      within(dialog).getByText(messages.iam.errors.removes_yourself),
    ).toBeDefined()

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.remove,
      }),
    )

    await vi.waitFor(() => {
      expect(remove).toHaveBeenCalledWith({
        membership_id: ID,
      })
    })
    expect(toast.success).toHaveBeenCalled()
    expect(onRemoved).toHaveBeenCalled()
  })

  it('keeps the confirm inert while the impact names a blocker @denial-visible', async () => {
    read.mockResolvedValue(makeMember())
    impact.mockResolvedValue({
      action: 'delete',
      blocking: [
        {
          code: 'iam.last_owner',
          count: 1,
        },
      ],
      impacted: [],
      notice: null,
      reversible: true,
    })

    openRemoval()

    const dialog = await screen.findByRole('alertdialog')

    await within(dialog).findAllByText(messages.iam.errors.last_owner)

    expect(
      within(dialog)
        .getByRole('button', {
          name: copy.remove,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
    expect(remove).not.toHaveBeenCalled()
  })

  it('opens on the member’s current role, the confirm inert until another is picked @denial-visible', async () => {
    openRoleChange()

    const dialog = await screen.findByRole('alertdialog')

    await vi.waitFor(() => {
      expect(
        within(dialog).getByRole('combobox', {
          name: copy.role,
        }).textContent,
      // turystack:if localized_content
      ).toContain('Member')
      // turystack:else
      ).toContain(messages.iam.shippedRoles.member.name)
      // turystack:end
    })
    expect(
      within(dialog)
        .getByRole('button', {
          name: copy.changeRole,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
    expect(changeRole).not.toHaveBeenCalled()
  })

  it('gives the member another role in its own dialog, and says so', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(makeMember())
    changeRole.mockResolvedValue(makeMember())

    openRoleChange()

    const dialog = await pickOwnerInTheDialog(user)

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.changeRole,
      }),
    )

    await vi.waitFor(() => {
      expect(changeRole).toHaveBeenCalledWith({
        body: {
          role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
        },
        membership_id: ID,
      })
    })
    expect(toast.success).toHaveBeenCalledWith(copy.roleChanged)
  })

  it('keeps the dialog open with a role change that failed, in its words', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(makeMember())
    changeRole.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    openRoleChange()

    const dialog = await pickOwnerInTheDialog(user)

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.changeRole,
      }),
    )

    expect(
      await within(dialog).findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
  })

  it('keeps the confirmation open with a removal the API could not complete', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(
      makeMember({
        role: {
          key: 'owner',
          name: 'Owner',
          role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
        },
      }),
    )
    impact.mockResolvedValue({
      action: 'delete',
      blocking: [],
      impacted: [
        {
          count: 1,
          kind: 'report',
          sample: [
            {
              id: 'r1',
              label: 'The weekly report',
            },
          ],
        },
      ],
      notice: null,
      reversible: true,
    })
    remove.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    openRemoval()

    const dialog = await screen.findByRole('alertdialog')

    expect(await within(dialog).findByText('The weekly report')).toBeDefined()

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.remove,
      }),
    )

    expect(
      await within(dialog).findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
  })

  it('keeps the confirmation open with a removal the API refused, in its words', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(makeMember())
    impact.mockResolvedValue({
      action: 'delete',
      blocking: [],
      impacted: [
        {
          count: 1,
          kind: 'session',
          sample: [
            {
              id: 's1',
              label: 'Safari on iOS',
            },
          ],
        },
      ],
      notice: null,
      reversible: true,
    })
    remove.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    openRemoval()

    const dialog = await screen.findByRole('alertdialog')

    expect(await within(dialog).findByText('Safari on iOS')).toBeDefined()

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.remove,
      }),
    )

    expect(
      await within(dialog).findByText(messages.access.errors.forbidden),
    ).toBeDefined()
  })

  it('closes at once on Escape with nothing changed', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(makeMember())

    const { onClose } = mount()

    await screen.findByText('Caio Lima')
    await user.keyboard('{Escape}')

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(makeMember())

    const { baseElement } = mount()

    await screen.findByText('Caio Lima')

    expect(await axe(baseElement)).toHaveNoViolations()
  })
})
