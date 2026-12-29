// turystack:file-if company_invite_only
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

import {
  makeOrganization,
  makeOrganizationMember,
  pageOf,
} from '@/support/test/fixtures/platform'
import { makeInvitation } from '@/support/test/fixtures/team'

import { OrganizationInvitationsCard } from './organization-invitations-card'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getOrganization } from '@/~sdk/organization/get-organization'
import { listOrganizationInvitations } from '@/~sdk/organization/list-organization-invitations'
import { listOrganizationMembers } from '@/~sdk/organization/list-organization-members'
import messages from '@/i18n/__BASE_LOCALE__/index'

const invitations = vi.fn()
const members = vi.fn()

answerWith(listOrganizationInvitations, invitations)

answerWith(listOrganizationMembers, members)

answerWith(getOrganization, () => Promise.resolve(makeOrganization()))

const copy = messages.iam.organizations

function mount(onSearchChange = vi.fn()) {
  return renderWithProviders(
    <OrganizationInvitationsCard
      onSearchChange={onSearchChange}
      organizationId="org_00UTbS6uO030GzsnP45TGzmy"
      search={{
        tab: 'invitations',
      }}
    />,
    {
      permissions: [
        'backoffice:organization_invitation.create',
      ],
    },
  )
}

/** The card asks twice: the page on screen, and whether one is still pending. */
function answerInvitations(
  listed: ReturnType<typeof makeInvitation>[],
  pending: ReturnType<typeof makeInvitation>[],
) {
  invitations.mockImplementation((query: { status?: string }) =>
    Promise.resolve(pageOf(query.status === undefined ? listed : pending)),
  )
}

function inviteButton() {
  return screen.queryByRole('button', {
    name: copy.inviteFirstOwner,
  })
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  members.mockResolvedValue(pageOf([]))
})

describe('inviting the first owner', () => {
  it('is offered while nobody belongs to it and no invitation waits', async () => {
    const user = userEvent.setup()

    answerInvitations(
      [
        makeInvitation({
          status: 'revoked',
        }),
      ],
      [],
    )

    mount()

    await user.click(
      await screen.findByRole('button', {
        name: copy.inviteFirstOwner,
      }),
    )

    expect(
      await screen.findByText(copy.inviteFirstOwnerDescription),
    ).toBeDefined()
  })

  it('is not offered while an invitation waits', async () => {
    answerInvitations(
      [
        makeInvitation(),
      ],
      [
        makeInvitation(),
      ],
    )

    mount()

    expect(await screen.findByText('__INVITED_VALUE__')).toBeDefined()
    expect(inviteButton()).toBeNull()
  })

  it('is not offered once someone belongs to it', async () => {
    answerInvitations(
      [
        makeInvitation({
          status: 'accepted',
        }),
      ],
      [],
    )
    members.mockResolvedValue(
      pageOf([
        makeOrganizationMember(),
      ]),
    )

    mount()

    expect(await screen.findByText('__INVITED_VALUE__')).toBeDefined()
    expect(inviteButton()).toBeNull()
  })
})

describe('an invitation of the organization', () => {
  it('opens from its row, the address holding which one', async () => {
    const onSearchChange = vi.fn()

    answerInvitations(
      [
        makeInvitation(),
      ],
      [
        makeInvitation(),
      ],
    )

    mount(onSearchChange)

    await userEvent
      .setup()
      .click(await screen.findByText('__INVITED_VALUE__'))

    expect(onSearchChange).toHaveBeenCalledWith({
      invitation: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
      tab: 'invitations',
    })
  })
})

describe('the outcomes of the invitations read @five-outcomes', () => {
  it('pending: no row and no refusal while the read is on its way', () => {
    invitations.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(screen.queryByText(copy.noInvitations)).toBeNull()
  })

  it('empty: an organization with no invitation says so', async () => {
    answerInvitations([], [])

    mount()

    expect(await screen.findByText(copy.noInvitations)).toBeDefined()
  })

  it('error: the failure in its words', async () => {
    invitations.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
    )

    mount()

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
  })

  it('denied: the reason @denial-visible', async () => {
    invitations.mockRejectedValue(
      apiFailure(403, 'access.forbidden', 'Forbidden'),
    )

    mount()

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()
  })

  it('success: each invitation, with its state', async () => {
    answerInvitations(
      [
        makeInvitation(),
      ],
      [
        makeInvitation(),
      ],
    )

    mount()

    expect(await screen.findByText('__INVITED_VALUE__')).toBeDefined()
    expect(
      screen.getByText(messages.iam.invitations.status.pending),
    ).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    answerInvitations([], [])

    const { container } = mount()

    await screen.findByText(copy.noInvitations)

    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('moving through the pages', () => {
  it('hands the next page up, to be written into the address', async () => {
    const user = userEvent.setup()
    const onSearchChange = vi.fn()
    const next = renderHookWithProviders(() => useComponentMessages()).result
      .current.pagination.next

    invitations.mockResolvedValue({
      ...pageOf([
        makeInvitation(),
      ]),
      meta: {
        limit: 10,
        mode: 'page',
        page: 1,
        total_items: 20,
        total_pages: 2,
      },
    })

    mount(onSearchChange)

    await user.click(
      await screen.findByRole('button', {
        name: next,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith(
      expect.objectContaining({
        page: '2',
        tab: 'invitations',
      }),
    )
  })
})
