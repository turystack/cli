import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { makeOrganization } from '@/support/test/fixtures/platform'

import { OrganizationDetailsCard } from './organization-details-card'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getOrganization } from '@/~sdk/organization/get-organization'
import messages from '@/i18n/__BASE_LOCALE__/index'

const read = vi.fn()

answerWith(getOrganization, read)

const copy = messages.iam.organizations

function mount() {
  return renderWithProviders(
    <OrganizationDetailsCard organizationId="org_00UTbS6uO030GzsnP45TGzmy" />,
  )
}

function retry() {
  return screen.queryByRole('button', {
    name: messages.app.actions.tryAgain,
  })
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('the outcomes of the organization read @five-outcomes', () => {
  it('pending: no retry while the read is on its way', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(retry()).toBeNull()
  })

  it('error: one that no longer exists, in its words, with a retry', async () => {
    read.mockRejectedValue(
      apiFailure(404, 'iam.organization_not_found', 'Not found'),
    )

    mount()

    expect(
      await screen.findByText(messages.iam.errors.organization_not_found),
    ).toBeDefined()
    expect(retry()).not.toBeNull()
  })

  it('denied: the reason, with no retry @denial-visible', async () => {
    read.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    mount()

    expect(
      await screen.findAllByText(messages.access.errors.forbidden),
    ).not.toHaveLength(0)
    expect(retry()).toBeNull()
  })

  it('success: its situation first, then its address, kind, status and mode', async () => {
    read.mockResolvedValue(makeOrganization())

    mount()

    expect(await screen.findByText(copy.activeTitle)).toBeDefined()
    expect(screen.getByText(copy.identification)).toBeDefined()
    expect(screen.getByText('@ribeiro-turismo')).toBeDefined()
    expect(screen.getByText(copy.kinds.customer)).toBeDefined()
    expect(screen.getByText(copy.statuses.active)).toBeDefined()
    // turystack:if workspaces
    expect(screen.getByText(copy.modes.multi)).toBeDefined()
    // turystack:end
  })

  it('says a suspended organization is closed, before its data', async () => {
    read.mockResolvedValue(
      makeOrganization({
        status: 'suspended',
      }),
    )

    mount()

    expect(await screen.findByText(copy.suspendedTitle)).toBeDefined()
    expect(screen.getByText(copy.suspendedDescription)).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(makeOrganization())

    const { container } = mount()

    await screen.findByText('@ribeiro-turismo')

    expect(await axe(container)).toHaveNoViolations()
  })
})
