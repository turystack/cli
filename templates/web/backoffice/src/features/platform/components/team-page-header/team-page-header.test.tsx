import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'
import { Page } from '@turystack/react-ui'

import type { TeamTab } from '@/features/platform/support/team/team.search'
import messages from '@/i18n/__BASE_LOCALE__/index'

import { TeamPageHeader } from './team-page-header'

function mount(tab: TeamTab) {
  const onCreateRole = vi.fn()
  const onInvite = vi.fn()

  renderWithProviders(
    <Page>
      <TeamPageHeader
        onCreateRole={onCreateRole}
        onInvite={onInvite}
        tab={tab}
      />
    </Page>,
    {
      permissions: [
        'backoffice:member.invite',
        'backoffice:role.create',
      ],
    },
  )

  return {
    onCreateRole,
    onInvite,
  }
}

describe('TeamPageHeader', () => {
  it.each([
    undefined,
    'pending',
  ] as const)('titles the page, and invites from the tab %s', async (tab) => {
    const { onInvite } = mount(tab)

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: messages.iam.team.title,
      }),
    ).toBeDefined()

    await userEvent.setup().click(
      await screen.findByRole('button', {
        name: messages.iam.invitations.invite,
      }),
    )

    expect(onInvite).toHaveBeenCalled()
  })

  it('offers a new role on the roles tab, in place of the invitation', async () => {
    const { onCreateRole } = mount('roles')

    await userEvent.setup().click(
      await screen.findByRole('button', {
        name: messages.iam.roles.new,
      }),
    )

    expect(onCreateRole).toHaveBeenCalled()
    expect(
      screen.queryByRole('button', {
        name: messages.iam.invitations.invite,
      }),
    ).toBeNull()
  })
})
