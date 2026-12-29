import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { makeUserMembership, pageOf } from '@/support/test/fixtures/platform'

import { UserMembershipsCard } from './user-memberships-card'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listUserMemberships } from '@/~sdk/user/list-user-memberships'
import type { UserSearch } from '@/features/platform/support/platform/platform.types'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'backoffice:organization.read',
]

const memberships = vi.fn()

answerWith(listUserMemberships, memberships)

const copy = messages.iam.people

function mount(
  onView = vi.fn(),
  onSearchChange = vi.fn(),
  search: UserSearch = {},
  permissions = READ,
) {
  return renderWithProviders(
    <UserMembershipsCard
      onSearchChange={onSearchChange}
      onView={onView}
      search={search}
      userId="usr_00UTbTGAj02vptbQdLyYx7M8"
    />,
    {
      permissions,
    },
  )
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('an organization the person belongs to', () => {
  it('opens the organization from the row, and from the row’s View details', async () => {
    const user = userEvent.setup()
    const onView = vi.fn()
    const membership = makeUserMembership()

    memberships.mockResolvedValue(
      pageOf([
        membership,
      ]),
    )

    mount(onView)

    await user.click(await screen.findByText(membership.organization.name))

    expect(onView).toHaveBeenCalledWith(membership)

    await user.click(
      screen.getByRole('button', {
        name: messages.app.actions.optionsOf.replace(
          '{name}',
          membership.organization.name,
        ),
      }),
    )
    await user.click(
      await screen.findByRole('menuitem', {
        name: messages.app.actions.viewDetails,
      }),
    )

    expect(onView).toHaveBeenCalledTimes(2)
  })

  it('stays plain text for who cannot open an organization @permission-opens-page', async () => {
    const onView = vi.fn()
    const membership = makeUserMembership()

    memberships.mockResolvedValue(
      pageOf([
        membership,
      ]),
    )

    mount(onView, vi.fn(), {}, [
      'backoffice:user.read',
    ])

    await userEvent
      .setup()
      .click(await screen.findByText(membership.organization.name))

    expect(onView).not.toHaveBeenCalled()
    expect(
      screen.queryByRole('button', {
        name: messages.app.actions.optionsOf.replace(
          '{name}',
          membership.organization.name,
        ),
      }),
    ).toBeNull()
  })
})

describe('the page of the organizations', () => {
  it('reads the page of the address, and hands the next one up on the same tab', async () => {
    const user = userEvent.setup()
    const onSearchChange = vi.fn()

    memberships.mockResolvedValue({
      ...pageOf([
        makeUserMembership(),
      ]),
      meta: {
        limit: 50,
        mode: 'page',
        page: 1,
        total_items: 60,
        total_pages: 2,
      },
    })

    mount(vi.fn(), onSearchChange, {
      limit: '50',
      tab: 'organizations',
    })

    await waitFor(() => {
      expect(memberships).toHaveBeenLastCalledWith({
        limit: '50',
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
      })
    })
    await user.click(await screen.findByTestId('pagination-next'))

    expect(onSearchChange).toHaveBeenCalledWith({
      limit: '50',
      page: '2',
      tab: 'organizations',
    })
  })
})

describe('the outcomes of the memberships read @five-outcomes', () => {
  it('empty: a person in no organization says so', async () => {
    memberships.mockResolvedValue(pageOf([]))

    mount()

    expect(await screen.findByText(copy.noMemberships)).toBeDefined()
  })

  it('error: the refusal in its words', async () => {
    memberships.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
    )

    mount()

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
  })

  it('success: where they belong, and the role in each', async () => {
    memberships.mockResolvedValue(
      pageOf([
        makeUserMembership(),
      ]),
    )

    mount()

    expect(await screen.findByText('Ribeiro Turismo')).toBeDefined()
    // turystack:if localized_content
    expect(screen.getByText('Owner')).toBeDefined()
    // turystack:else
    expect(screen.getByText(messages.iam.shippedRoles.owner.name)).toBeDefined()
    // turystack:end
  })

  it('has no accessibility violations @axe-clean', async () => {
    memberships.mockResolvedValue(pageOf([]))

    const { container } = mount()

    await screen.findByText(copy.noMemberships)

    expect(await axe(container)).toHaveNoViolations()
  })
})
