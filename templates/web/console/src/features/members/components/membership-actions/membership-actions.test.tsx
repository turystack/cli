import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import {
  makeMember,
  pageOf,
  refused,
} from '@/support/test/fixtures/organization'

import { MembershipActions } from './membership-actions'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getMemberImpact } from '@/~sdk/membership/get-member-impact'
import { listRoles } from '@/~sdk/role/list-roles'
import messages from '@/i18n/__BASE_LOCALE__/index'

const impact = vi.fn()

answerWith(getMemberImpact, impact)

answerWith(listRoles, () => Promise.resolve(pageOf([])))

const copy = messages.iam.members

async function open(
  member = makeMember(),
  permissions: PermissionId[] = [
    'console:member.change_role',
    'console:member.remove',
  ],
) {
  const onView = vi.fn()
  const user = userEvent.setup()

  renderWithProviders(<MembershipActions member={member} onView={onView} />, {
    permissions,
  })
  await user.click(
    screen.getByRole('button', {
      name: messages.app.actions.optionsOf.replace('{name}', 'Caio Lima'),
    }),
  )

  return {
    onView,
    user,
  }
}

describe('MembershipActions', () => {
  it('opens with View details, then Change role, then the removal', async () => {
    await open()

    expect(
      (await screen.findAllByRole('menuitem')).map((item) => item.textContent),
    ).toEqual([
      messages.app.actions.viewDetails,
      copy.changeRole,
      copy.removeLabel,
    ])
  })

  it('opens the member’s details from the row options', async () => {
    const { onView, user } = await open()

    await user.click(
      await screen.findByRole('menuitem', {
        name: messages.app.actions.viewDetails,
      }),
    )

    await vi.waitFor(() => {
      expect(onView).toHaveBeenCalledWith(makeMember())
    })
  })

  it('changes the role in its own dialog, from the row options', async () => {
    const { user } = await open()

    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.changeRole,
      }),
    )

    const dialog = await screen.findByRole('alertdialog')

    expect(
      within(dialog).getByRole('combobox', {
        name: copy.role,
      }),
    ).toBeDefined()
  })

  it('asks before removing, with what the removal reaches', async () => {
    impact.mockReturnValue(new Promise(() => undefined))

    const { user } = await open()

    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.removeLabel,
      }),
    )

    expect(await screen.findByRole('alertdialog')).toBeDefined()
  })

  it('keeps Change role and removing of the last one in charge, inert, with the API’s reason @denial-visible', async () => {
    await open(
      makeMember({
        can: {
          change_role: refused('iam.last_owner'),
          delete: refused('iam.last_owner'),
        },
      }),
    )

    for (const name of [
      copy.changeRole,
      copy.removeLabel,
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
      screen.getAllByText(messages.iam.errors.last_owner).length,
    ).toBeGreaterThan(0)
  })

  it('keeps Change role and removing inert without the permission @denial-visible', async () => {
    await open(makeMember(), [])

    for (const name of [
      copy.changeRole,
      copy.removeLabel,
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
