// turystack:file-if company_invite_only
import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { makeInvitation } from '@/support/test/fixtures/team'

import { OrganizationInvitationSheet } from './organization-invitation-sheet'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getOrganizationInvitation } from '@/~sdk/organization/get-organization-invitation'
import messages from '@/i18n/__BASE_LOCALE__/index'

const read = vi.fn()

answerWith(getOrganizationInvitation, read)

const copy = messages.iam.invitations
const PATH = {
  invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
  organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
}

function mount(invitationId: string | undefined = PATH.invitation_id) {
  return renderWithProviders(
    <OrganizationInvitationSheet
      invitationId={invitationId}
      onDismiss={vi.fn()}
      organizationId={PATH.organization_id}
    />,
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

describe('the outcomes of the invitation read @five-outcomes', () => {
  it('closed: nothing is read while the address holds no invitation', () => {
    renderWithProviders(
      <OrganizationInvitationSheet
        invitationId={undefined}
        onDismiss={vi.fn()}
        organizationId={PATH.organization_id}
      />,
    )

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(read).not.toHaveBeenCalled()
  })

  it('pending: the sheet is open, with no retry', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(screen.getByRole('dialog')).toBeDefined()
    expect(retry()).toBeNull()
  })

  it('error: an invitation that is gone reads in its words, with a retry', async () => {
    read.mockRejectedValue(
      apiFailure(404, 'iam.invitation_not_found', 'Not found'),
    )

    mount()

    expect(
      await screen.findByText(messages.iam.errors.invitation_not_found),
    ).toBeDefined()
    expect(retry()).not.toBeNull()
  })

  it('denied: the reason, with no retry @denial-visible', async () => {
    read.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    mount()

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()
    expect(retry()).toBeNull()
  })

  it('success: the contact, the role, the state and both dates', async () => {
    read.mockResolvedValue(makeInvitation())

    mount()

    expect(await screen.findByText('__INVITED_VALUE__')).toBeDefined()
    expect(read).toHaveBeenCalledWith(PATH)

    const sheet = screen.getByRole('dialog')

    for (const label of [
      copy.statusLabel,
      copy.role,
      copy.sent,
      copy.expires,
    ]) {
      expect(within(sheet).getByText(label)).toBeDefined()
    }
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(makeInvitation())

    mount()

    await screen.findByText('__INVITED_VALUE__')

    expect(await axe(document.body)).toHaveNoViolations()
  })
})
