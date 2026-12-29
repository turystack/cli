// turystack:file-if company_invite_only
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { makeOrganization } from '@/support/test/fixtures/platform'
import { makeInvitation } from '@/support/test/fixtures/team'

import { OrganizationOwnerSheet } from './organization-owner-sheet'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { inviteFirstOwner } from '@/~sdk/organization/invite-first-owner'
import messages from '@/i18n/__BASE_LOCALE__/index'

const invite = vi.fn()

answerWith(inviteFirstOwner, invite)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.organizations
const invitationCopy = messages.iam.invitations

describe('OrganizationOwnerSheet', () => {
  it('shows nothing while closed', () => {
    renderWithProviders(<OrganizationOwnerSheet onClose={vi.fn()} open={false} />)

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens on a new organization', () => {
    renderWithProviders(<OrganizationOwnerSheet onClose={vi.fn()} open />)

    expect(
      screen.getByRole('dialog', {
        name: copy.new,
      }),
    ).toBeDefined()
  })

  it('invites the first owner, closes and says so', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

// turystack:if invite_link
    invite.mockResolvedValue({
      ...makeInvitation(),
      link: 'https://auth.acme.test/invitation?token=k3Jf9xQ2',
    })
// turystack:else
    invite.mockResolvedValue(makeInvitation())
// turystack:end

    renderWithProviders(
      <OrganizationOwnerSheet
        onClose={onClose}
        open
        organization={makeOrganization()}
      />,
    )

    expect(
      screen.getByRole('dialog', {
        name: copy.inviteFirstOwner,
      }),
    ).toBeDefined()

    await user.type(
      screen.getByRole('textbox', {
        name: invitationCopy.__INVITED_CONTACT__,
      }),
      '__INVITED_VALUE__{Enter}',
    )

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
    expect(toast.success).toHaveBeenCalledWith(
      copy.ownerInvited.replace('{contact}', '__INVITED_VALUE__'),
    )
// turystack:if invite_link
    expect(
      await screen.findByRole('button', {
        name: invitationCopy.copyLink,
      }),
    ).toBeDefined()
// turystack:end
  })

  it('asks before leaving with something typed', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

    renderWithProviders(<OrganizationOwnerSheet onClose={onClose} open />)

    await user.type(
      screen.getByRole('textbox', {
        name: copy.name,
      }),
      'Acme',
    )
    await user.click(
      screen.getByRole('button', {
        name: invitationCopy.cancel,
      }),
    )

    expect(await screen.findByRole('alertdialog')).toBeDefined()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('has no accessibility violations @axe-clean', async () => {
    renderWithProviders(<OrganizationOwnerSheet onClose={vi.fn()} open />)

    expect(await axe(document.body)).toHaveNoViolations()
  })
})
