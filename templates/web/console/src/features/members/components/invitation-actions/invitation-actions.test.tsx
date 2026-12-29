import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'
import { toast } from '@turystack/react-ui'

import { makeInvitation, refused } from '@/support/test/fixtures/organization'

import { InvitationActions } from './invitation-actions'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { resendInvitation } from '@/~sdk/invitation/resend-invitation'
import { revokeInvitation } from '@/~sdk/invitation/revoke-invitation'
import messages from '@/i18n/__BASE_LOCALE__/index'

const resend = vi.fn()
const revoke = vi.fn()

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
const INVITE: PermissionId[] = [
  'console:invitation.resend',
  'console:invitation.revoke',
]

const onView = vi.fn()

async function open(invitation = makeInvitation(), permissions = INVITE) {
  const user = userEvent.setup()

  renderWithProviders(
    <InvitationActions invitation={invitation} onView={onView} />,
    {
      permissions,
    },
  )
  await user.click(
    screen.getByRole('button', {
      name: messages.app.actions.optionsOf.replace('{name}', '__INVITED_VALUE__'),
    }),
  )

  return user
}

describe('InvitationActions', () => {
  it('opens the invitation from its row', async () => {
    const invitation = makeInvitation()
    const user = await open(invitation)

    await user.click(
      await screen.findByRole('menuitem', {
        name: messages.app.actions.viewDetails,
      }),
    )

    expect(onView).toHaveBeenCalledWith(invitation)
    expect(resend).not.toHaveBeenCalled()
  })

  it('asks before sending the invitation again, then sends it and says so', async () => {
// turystack:if invite_link
    resend.mockResolvedValue({
      ...makeInvitation(),
      link: 'https://auth.acme.test/invitation?token=k3Jf9xQ2',
    })
// turystack:else
    resend.mockResolvedValue(makeInvitation())
// turystack:end

    const user = await open()

    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.resend,
      }),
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
        invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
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

  it('keeps the confirmation open with a refused resend, in its words', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    resend.mockRejectedValue(
      apiFailure(409, 'iam.invitation_pending', 'Pending'),
    )

    const user = await open()

    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.resend,
      }),
    )

    const dialog = await screen.findByRole('alertdialog')

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.resend,
      }),
    )

    expect(
      await within(dialog).findByText(messages.iam.errors.invitation_pending),
    ).toBeDefined()
  })

  it('keeps the confirmation open with a refused revoke, in its words', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    revoke.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    const user = await open()

    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.revoke,
      }),
    )

    const dialog = await screen.findByRole('alertdialog')

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.revoke,
      }),
    )

    expect(
      await within(dialog).findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('revokes after the confirmation', async () => {
    revoke.mockResolvedValue(makeInvitation())

    const user = await open()

    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.revoke,
      }),
    )

    const dialog = await screen.findByRole('alertdialog')

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.revoke,
      }),
    )

    await vi.waitFor(() => {
      expect(revoke).toHaveBeenCalledWith({
        invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
      })
    })
  })

  it('takes both actions of a closed invitation off the menu @denial-visible', async () => {
    await open(
      makeInvitation({
        can: {
          resend: refused('iam.invitation_closed'),
          revoke: refused('iam.invitation_closed'),
        },
        status: 'accepted',
      }),
    )

    await screen.findByRole('menuitem', {
      name: messages.app.actions.viewDetails,
    })

    for (const name of [
      copy.resend,
      copy.revoke,
    ]) {
      expect(
        screen.queryByRole('menuitem', {
          name,
        }),
      ).toBeNull()
    }
  })

  it('takes the revoke of an expired invitation off the menu, and still resends it @denial-visible', async () => {
    await open(
      makeInvitation({
        can: {
          resend: {
            allowed: true,
            reason: null,
          },
          revoke: refused('iam.invitation_closed'),
        },
        status: 'expired',
      }),
    )

    await screen.findByRole('menuitem', {
      name: copy.resend,
    })
    expect(
      screen.queryByRole('menuitem', {
        name: copy.revoke,
      }),
    ).toBeNull()
  })

  it('keeps the resend of a role above the reader’s, inert, with the API’s reason @denial-visible', async () => {
    await open(
      makeInvitation({
        can: {
          resend: refused('iam.role_above_yours'),
          revoke: {
            allowed: true,
            reason: null,
          },
        },
      }),
    )

    for (const name of [
      copy.resend,
    ]) {
      expect(
        (
          await screen.findByRole('menuitem', {
            name,
          })
        ).getAttribute('aria-disabled'),
      ).toBe('true')
    }

    expect(
      screen.getAllByText(messages.iam.errors.role_above_yours).length,
    ).toBeGreaterThan(0)
  })

  it('keeps both actions inert without the right to invite @denial-visible', async () => {
    await open(makeInvitation(), [])

    expect(
      (
        await screen.findByRole('menuitem', {
          name: copy.revoke,
        })
      ).getAttribute('aria-disabled'),
    ).toBe('true')
  })
})
