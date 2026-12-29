import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { UserMembershipActions } from './user-membership-actions'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { makeUserMembership } from '@/support/test/fixtures/platform'
import { renderWithProviders } from '@turystack/react-testing'

async function open() {
  const row = makeUserMembership()
  const onView = vi.fn()
  const user = userEvent.setup()
  const view = renderWithProviders(
    <UserMembershipActions
      membership={row}
      onView={onView}
    />,
  )

  await user.click(
    screen.getByRole('button', {
      name: messages.app.actions.optionsOf.replace('{name}', row.organization.name),
    }),
  )

  return {
    ...view,
    onView,
    row,
    user,
  }
}

describe('UserMembershipActions', () => {
  it('opens with View details, and hands the row up to be shown', async () => {
    const { onView, row, user } = await open()
    const items = await screen.findAllByRole('menuitem')

    expect(items[0]?.textContent).toBe(messages.app.actions.viewDetails)

    await user.click(
      screen.getByRole('menuitem', {
        name: messages.app.actions.viewDetails,
      }),
    )

    expect(onView).toHaveBeenCalledWith(row)
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = await open()

    await screen.findAllByRole('menuitem')

    expect(await axe(container)).toHaveNoViolations()
  })
})
