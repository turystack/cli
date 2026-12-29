import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { OrganizationMemberActions } from './organization-member-actions'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { makeOrganizationMember } from '@/support/test/fixtures/platform'
import { renderWithProviders } from '@turystack/react-testing'

async function open() {
  const row = makeOrganizationMember()
  const onView = vi.fn()
  const user = userEvent.setup()
  const view = renderWithProviders(
    <OrganizationMemberActions
      member={row}
      onView={onView}
    />,
  )

  await user.click(
    screen.getByRole('button', {
      name: messages.app.actions.optionsOf.replace('{name}', row.user.name),
    }),
  )

  return {
    ...view,
    onView,
    row,
    user,
  }
}

describe('OrganizationMemberActions', () => {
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
