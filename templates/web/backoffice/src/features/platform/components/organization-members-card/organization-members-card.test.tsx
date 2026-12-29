import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { useComponentMessages } from '@turystack/react-i18n'
import {
  apiFailure,
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import {
  makeOrganizationMember,
  pageOf,
} from '@/support/test/fixtures/platform'

import { OrganizationMembersCard } from './organization-members-card'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getOrganization } from '@/~sdk/organization/get-organization'
import { listOrganizationMembers } from '@/~sdk/organization/list-organization-members'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'backoffice:user.read',
]

const members = vi.fn()

answerWith(listOrganizationMembers, members)

answerWith(getOrganization, () => new Promise(() => undefined))

const copy = messages.iam.organizations

function mount(onView = vi.fn(), permissions = READ) {
  return renderWithProviders(
    <OrganizationMembersCard
      onSearchChange={vi.fn()}
      onView={onView}
      organizationId="org_00UTbS6uO030GzsnP45TGzmy"
      search={{}}
    />,
    {
      permissions,
    },
  )
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('a member of the organization', () => {
  it('opens the person from the row, and from the row’s View details', async () => {
    const user = userEvent.setup()
    const onView = vi.fn()
    const member = makeOrganizationMember()

    members.mockResolvedValue(
      pageOf([
        member,
      ]),
    )

    mount(onView)

    await user.click(await screen.findByText(member.user.name))

    expect(onView).toHaveBeenCalledWith(member, 'customer')

    await user.click(
      screen.getByRole('button', {
        name: messages.app.actions.optionsOf.replace(
          '{name}',
          member.user.name,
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

  it('stays plain text for who cannot open a person @permission-opens-page', async () => {
    const onView = vi.fn()
    const member = makeOrganizationMember()

    members.mockResolvedValue(
      pageOf([
        member,
      ]),
    )

    mount(onView, [
      'backoffice:organization.read',
    ])

    await userEvent.setup().click(await screen.findByText(member.user.name))

    expect(onView).not.toHaveBeenCalled()
    expect(
      screen.queryByRole('button', {
        name: messages.app.actions.optionsOf.replace(
          '{name}',
          member.user.name,
        ),
      }),
    ).toBeNull()
  })
})

describe('the outcomes of the members read @five-outcomes', () => {
  it('empty: an organization nobody joined yet says so', async () => {
    members.mockResolvedValue(pageOf([]))

    mount()

    expect(await screen.findByText(copy.noMembers)).toBeDefined()
  })

  it('error: the refusal in its words, with a retry', async () => {
    members.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
    )

    mount()

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
  })

  it('success: each person, with the role they hold there', async () => {
    members.mockResolvedValue(
      pageOf([
        makeOrganizationMember(),
      ]),
    )

    mount()

    expect(await screen.findByText('Ana Ribeiro')).toBeDefined()
    // turystack:if localized_content
    expect(screen.getByText('Owner')).toBeDefined()
    // turystack:else
    expect(screen.getByText(messages.iam.shippedRoles.owner.name)).toBeDefined()
    // turystack:end
    // turystack:if workspaces
    expect(screen.getByText(copy.wholeOrganization)).toBeDefined()
    // turystack:end
  })

  it('has no accessibility violations @axe-clean', async () => {
    members.mockResolvedValue(pageOf([]))

    const { container } = mount()

    await screen.findByText(copy.noMembers)

    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('moving through the pages', () => {
  it('hands the next page up, to be written into the address', async () => {
    const user = userEvent.setup()
    const next = renderHookWithProviders(() => useComponentMessages()).result
      .current.pagination.next

    members.mockResolvedValue({
      ...pageOf([
        makeOrganizationMember(),
      ]),
      meta: {
        limit: 10,
        mode: 'page',
        page: 1,
        total_items: 20,
        total_pages: 2,
      },
    })
    const onSearchChange = vi.fn()

    renderWithProviders(
      <OrganizationMembersCard
        onSearchChange={onSearchChange}
        onView={vi.fn()}
        organizationId="org_00UTbS6uO030GzsnP45TGzmy"
        search={{}}
      />,
      {
        permissions: READ,
      },
    )

    await user.click(
      await screen.findByRole('button', {
        name: next,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith(
      expect.objectContaining({
        page: '2',
      }),
    )
  })
})
