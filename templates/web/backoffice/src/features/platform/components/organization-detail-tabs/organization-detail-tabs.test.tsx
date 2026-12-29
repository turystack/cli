import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'

import {
// turystack:if company_invite_only
  makeOrganization,
// turystack:end
  makeOrganizationMember,
  pageOf,
} from '@/support/test/fixtures/platform'

import { OrganizationDetailTabs } from './organization-detail-tabs'
import { answerWith } from '__SCOPE__/web-ui/testing'
// turystack:if company_invite_only
import { getOrganization } from '@/~sdk/organization/get-organization'
// turystack:end
import { listOrganizationMembers } from '@/~sdk/organization/list-organization-members'
import type { OrganizationTab } from '@/features/platform/support/organizations/organizations.query'
import messages from '@/i18n/__BASE_LOCALE__/index'

const members = vi.fn()

answerWith(listOrganizationMembers, members)
// turystack:if company_invite_only

const organization = vi.fn()

answerWith(getOrganization, organization)
// turystack:end

const copy = messages.iam.organizations

function mount(tab?: OrganizationTab) {
  const onTabChange = vi.fn()

  renderWithProviders(
    <OrganizationDetailTabs
// turystack:if company_invite_only
      invitations={<span>the invitations</span>}
// turystack:end
      members={<span>the members</span>}
      onTabChange={onTabChange}
      organizationId="org_00UTbS6uO030GzsnP45TGzmy"
      overview={<span>the overview</span>}
      tab={tab}
    />,
  )

  return onTabChange
}

// turystack:if company_invite_only
beforeEach(() => {
  organization.mockResolvedValue(makeOrganization())
})

// turystack:end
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

describe('OrganizationDetailTabs', () => {
  it('opens on the overview, counting the members from the API total', async () => {
    members.mockResolvedValue({
      ...pageOf([
        makeOrganizationMember(),
      ]),
      meta: {
        limit: 1,
        mode: 'page',
        page: 1,
        total_items: 9,
        total_pages: 9,
      },
    })

    mount()

    expect(screen.getByText('the overview')).toBeDefined()
    expect(
      await screen.findByRole('tab', {
        name: new RegExp(`${copy.members}.*9`, 'u'),
      }),
    ).toBeDefined()
  })

  it('shows the members on their tab, and hands a switch up', async () => {
    members.mockReturnValue(new Promise(() => undefined))

    const onTabChange = mount('members')

    expect(screen.getByText('the members')).toBeDefined()

    await userEvent.setup().click(
      screen.getByRole('tab', {
        name: copy.overview,
      }),
    )

    expect(onTabChange).toHaveBeenCalledWith(undefined)
  })

// turystack:if company_invite_only
  it('switches to the invitations of a customer', async () => {
    members.mockReturnValue(new Promise(() => undefined))

    const onTabChange = mount()

    await userEvent.setup().click(
      await screen.findByRole('tab', {
        name: copy.invitations,
      }),
    )

    expect(onTabChange).toHaveBeenCalledWith('invitations')
  })

  it('has no invitations tab for the platform', async () => {
    members.mockResolvedValue(pageOf([]))
    organization.mockResolvedValue(
      makeOrganization({
        kind: 'platform',
      }),
    )

    mount()

    await vi.waitFor(() => {
      expect(organization).toHaveBeenCalled()
    })
    expect(
      screen.queryByRole('tab', {
        name: copy.invitations,
      }),
    ).toBeNull()
  })

// turystack:end
  it('switches to the members tab', async () => {
    members.mockReturnValue(new Promise(() => undefined))

    const onTabChange = mount()

    await userEvent.setup().click(
      screen.getByRole('tab', {
        name: copy.members,
      }),
    )

    expect(onTabChange).toHaveBeenCalledWith('members')
  })
})
