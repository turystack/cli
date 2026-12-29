import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { makeInvitation, pageOf } from '@/support/test/fixtures/team'

import { TeamTabs } from './team-tabs'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listInvitations } from '@/~sdk/invitation/list-invitations'
import type { TeamTab } from '@/features/platform/support/team/team.search'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'backoffice:member.read',
]

const read = vi.fn()

answerWith(listInvitations, read)

const copy = messages.iam.team

function mount(tab?: TeamTab) {
  const onTabChange = vi.fn()

  renderWithProviders(
    <TeamTabs
      invitations={<span>the pending invitations</span>}
      members={<span>the members</span>}
      onTabChange={onTabChange}
      roles={<span>the roles</span>}
      tab={tab}
    />,
    {
      permissions: READ,
    },
  )

  return onTabChange
}

// The tab list measures itself; jsdom has no ResizeObserver.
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

describe('the team tabs', () => {
  it('shows the members, and counts the pending invitations from the API total', async () => {
    read.mockResolvedValue({
      ...pageOf([
        makeInvitation(),
      ]),
      meta: {
        limit: 1,
        mode: 'page',
        page: 1,
        total_items: 3,
        total_pages: 3,
      },
    })

    mount()

    expect(screen.getByText('the members')).toBeDefined()
    expect(screen.queryByText('the pending invitations')).toBeNull()
    expect(
      await screen.findByRole('tab', {
        name: new RegExp(`${copy.invitations}.*3`, 'u'),
      }),
    ).toBeDefined()
    expect(read).toHaveBeenCalledWith({
      limit: 1,
      status: 'pending',
    })
  })

  it('shows the pending invitations on their tab, and hands a switch up', async () => {
    read.mockReturnValue(new Promise(() => undefined))

    const onTabChange = mount('pending')

    expect(screen.getByText('the pending invitations')).toBeDefined()

    await userEvent.setup().click(
      screen.getByRole('tab', {
        name: copy.members,
      }),
    )

    expect(onTabChange).toHaveBeenCalledWith(undefined)
  })

  it('shows the roles on their tab, and hands the switch up', async () => {
    read.mockReturnValue(new Promise(() => undefined))

    const onTabChange = mount('roles')

    expect(screen.getByText('the roles')).toBeDefined()

    await userEvent.setup().click(
      screen.getByRole('tab', {
        name: copy.invitations,
      }),
    )

    expect(onTabChange).toHaveBeenCalledWith('pending')
  })

  it('counts nothing when the API answers by cursor, and switches to the pending tab', async () => {
    read.mockResolvedValue({
      data: [],
      meta: {
        has_more: false,
        limit: 1,
        mode: 'cursor',
      },
    })

    const onTabChange = mount()

    expect(
      screen.getByRole('tab', {
        name: copy.invitations,
      }),
    ).toBeDefined()

    await userEvent.setup().click(
      screen.getByRole('tab', {
        name: copy.roles,
      }),
    )

    expect(onTabChange).toHaveBeenCalledWith('roles')
  })
})
