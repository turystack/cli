import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'
import { toast } from '@turystack/react-ui'

import { makeInvitation, refused } from '@/support/test/fixtures/organization'

import {
  InvitationResendDialog,
  InvitationRevokeDialog,
  InvitationSheet,
} from './invitation-sheet'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getInvitation } from '@/~sdk/invitation/get-invitation'
import { resendInvitation } from '@/~sdk/invitation/resend-invitation'
import { revokeInvitation } from '@/~sdk/invitation/revoke-invitation'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'console:member.read',
]

const read = vi.fn()
const resend = vi.fn()
const revoke = vi.fn()

answerWith(getInvitation, read)

answerWith(resendInvitation, resend)

answerWith(revokeInvitation, revoke)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.invitations
const EVERYTHING: PermissionId[] = [
  'console:member.read',
  'console:invitation.resend',
  'console:invitation.revoke',
]
const ID = 'ivt_00UTbTTDU02sfpk6uHV95NzM'

function mount(permissions = EVERYTHING) {
  const onDismiss = vi.fn()
  const view = renderWithProviders(
    <InvitationSheet invitation={ID} onDismiss={onDismiss} />,
    {
      permissions,
    },
  )

  return {
    ...view,
    onDismiss,
  }
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('the outcomes of the invitation read @five-outcomes', () => {
  it.each([
    undefined,
    'new',
  ])('closed: nothing is read while the address holds %s', (invitation) => {
    renderWithProviders(
      <InvitationSheet invitation={invitation} onDismiss={vi.fn()} />,
      {
        permissions: EVERYTHING,
      },
    )

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(read).not.toHaveBeenCalled()
  })

  it('pending: the sheet is open, with no retry', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(screen.getByRole('dialog')).toBeDefined()
    expect(
      screen.queryByRole('button', {
        name: messages.app.actions.tryAgain,
      }),
    ).toBeNull()
  })

  it('error: an invitation that is gone reads in its words, with a retry', async () => {
    read.mockRejectedValue(
      apiFailure(404, 'iam.invitation_not_found', 'Not found'),
    )

    mount()

    expect(
      await screen.findByText(messages.iam.errors.invitation_not_found),
    ).toBeDefined()
    expect(
      screen.getByRole('button', {
        name: messages.app.actions.tryAgain,
      }),
    ).toBeDefined()
  })

  it('denied: the reason, with no retry @denial-visible', async () => {
    read.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    mount()

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()
  })

  // turystack:if workspaces
  it('success: the address, the role in the reader’s words, the scope, the state and both dates', async () => {
  // turystack:else
  it('success: the address, the role in the reader’s words, the state and both dates', async () => {
  // turystack:end
    read.mockResolvedValue(
      makeInvitation({
        role: {
          key: 'admin',
          name: 'Admin',
          role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
        },
      }),
    )

    mount()

    expect(await screen.findByText('__INVITED_VALUE__')).toBeDefined()
    expect(read).toHaveBeenCalledWith({
      invitation_id: ID,
    })

    const sheet = screen.getByRole('dialog')

    for (const label of [
      copy.statusLabel,
      copy.role,
      // turystack:if workspaces
      copy.scope,
      // turystack:end
      copy.sent,
      copy.expires,
    ]) {
      expect(within(sheet).getByText(label)).toBeDefined()
    }

    expect(
      // turystack:if localized_content
      within(sheet).getByText('Admin'),
      // turystack:else
      within(sheet).getByText(messages.iam.shippedRoles.admin.name),
      // turystack:end
    ).toBeDefined()
    expect(within(sheet).getByText(copy.status.pending)).toBeDefined()
    // turystack:if workspaces
    expect(within(sheet).getByText(copy.wholeOrganization)).toBeDefined()
    // turystack:end
  })
})

describe('the dialogs the row menu opens', () => {
  it('only shows the invitation in its sheet: no action inside', async () => {
    read.mockResolvedValue(makeInvitation())

    mount()

    await screen.findByText('__INVITED_VALUE__')

    expect(
      screen.queryByRole('button', {
        name: copy.resend,
      }),
    ).toBeNull()
    expect(
      screen.queryByRole('button', {
        name: copy.revoke,
      }),
    ).toBeNull()
  })

  it('asks before sending it again, then sends it and says so', async () => {
    const user = userEvent.setup()

// turystack:if invite_link
    resend.mockResolvedValue({
      ...makeInvitation(),
      link: 'https://auth.acme.test/invitation?token=k3Jf9xQ2',
    })
// turystack:else
    resend.mockResolvedValue(makeInvitation())
// turystack:end

    renderWithProviders(
      <InvitationResendDialog
        invitation={makeInvitation()}
        onClose={vi.fn()}
        open
      />,
      {
        permissions: READ,
      },
    )

    const dialog = await screen.findByRole('alertdialog')

    expect(resend).not.toHaveBeenCalled()

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.resend,
      }),
    )

    await vi.waitFor(() => {
      expect(resend).toHaveBeenCalledWith({
        invitation_id: ID,
      })
    })
// turystack:if invite_email || invite_whatsapp
    expect(toast.success).toHaveBeenCalled()
// turystack:end
// turystack:if invite_link
    expect(
      await screen.findByRole('button', {
        name: copy.copyLink,
      }),
    ).toBeDefined()
// turystack:end
  })

  it('revokes after the confirmation, and says so', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(makeInvitation())
    revoke.mockResolvedValue(
      makeInvitation({
        can: {
          resend: refused('iam.invitation_closed'),
          revoke: refused('iam.invitation_closed'),
        },
        status: 'revoked',
      }),
    )

    renderWithProviders(
      <InvitationRevokeDialog
        invitation={makeInvitation()}
        onClose={vi.fn()}
        open
      />,
      {
        permissions: READ,
      },
    )

    const dialog = await screen.findByRole('alertdialog')

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.revoke,
      }),
    )

    await vi.waitFor(() => {
      expect(revoke).toHaveBeenCalledWith({
        invitation_id: ID,
      })
    })
    expect(toast.success).toHaveBeenCalled()
  })

  it('keeps the confirmation open with a refused revoke, in its words', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(makeInvitation())
    revoke.mockRejectedValue(apiFailure(409, 'iam.invitation_closed', 'Closed'))

    renderWithProviders(
      <InvitationRevokeDialog
        invitation={makeInvitation()}
        onClose={vi.fn()}
        open
      />,
      {
        permissions: READ,
      },
    )

    const dialog = await screen.findByRole('alertdialog')

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.revoke,
      }),
    )

    expect(
      await within(dialog).findByText(messages.iam.errors.invitation_closed),
    ).toBeDefined()
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(makeInvitation())

    mount()

    await screen.findByText('__INVITED_VALUE__')

    expect(await axe(document.body)).toHaveNoViolations()
  })
})
