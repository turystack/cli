// turystack:file-if company_invite_only
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'
import { toast } from '@turystack/react-ui'

import { makeInvitation, refused } from '@/support/test/fixtures/team'

import { OrganizationInvitationActions } from './organization-invitation-actions'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { resendOrganizationInvitation } from '@/~sdk/organization/resend-organization-invitation'
import { revokeOrganizationInvitation } from '@/~sdk/organization/revoke-organization-invitation'
import messages from '@/i18n/__BASE_LOCALE__/index'

const resend = vi.fn()
const revoke = vi.fn()

answerWith(resendOrganizationInvitation, resend)

answerWith(revokeOrganizationInvitation, revoke)

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.invitations
const EVERYTHING: PermissionId[] = [
  'backoffice:organization_invitation.resend',
  'backoffice:organization_invitation.revoke',
]
const PATH = {
  invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
  organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
}

const onView = vi.fn()

async function open(invitation = makeInvitation(), permissions = EVERYTHING) {
  const user = userEvent.setup()

  renderWithProviders(
    <OrganizationInvitationActions
      invitation={invitation}
      onView={onView}
      organizationId={PATH.organization_id}
    />,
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

async function confirm(name: string, user: Awaited<ReturnType<typeof open>>) {
  await user.click(
    await screen.findByRole('menuitem', {
      name,
    }),
  )

  const dialog = await screen.findByRole('alertdialog')

  await user.click(
    within(dialog).getByRole('button', {
      name,
    }),
  )

  return dialog
}

describe('OrganizationInvitationActions', () => {
  it('opens the invitation from its row', async () => {
    const invitation = makeInvitation()
    const user = await open(invitation)

    await user.click(
      await screen.findByRole('menuitem', {
        name: messages.app.actions.viewDetails,
      }),
    )

    expect(onView).toHaveBeenCalledWith(invitation)
  })

  it('sends the invitation again after the confirmation', async () => {
// turystack:if invite_link
    resend.mockResolvedValue({
      ...makeInvitation(),
      link: 'https://auth.acme.test/invitation?token=k3Jf9xQ2',
    })
// turystack:else
    resend.mockResolvedValue(makeInvitation())
// turystack:end

    await confirm(copy.resend, await open())

    await vi.waitFor(() => {
      expect(resend).toHaveBeenCalledWith(PATH)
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
    revoke.mockResolvedValue(makeInvitation())

    await confirm(copy.revoke, await open())

    await vi.waitFor(() => {
      expect(revoke).toHaveBeenCalledWith(PATH)
    })
    expect(toast.success).toHaveBeenCalled()
  })

  it.each([
    [
      'resend',
      resend,
    ],
    [
      'revoke',
      revoke,
    ],
  ] as const)('keeps the confirmation open with a refused %s, in its words', async (action, write) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    write.mockRejectedValue(apiFailure(409, 'iam.invitation_closed', 'Closed'))

    const dialog = await confirm(copy[action], await open())

    expect(
      await within(dialog).findByText(messages.iam.errors.invitation_closed),
    ).toBeDefined()
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('reports a failure nobody expected, and says it in the confirmation', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    revoke.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    const dialog = await confirm(copy.revoke, await open())

    expect(
      await within(dialog).findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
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
      EVERYTHING,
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

  it('keeps both actions inert without the permission @denial-visible', async () => {
    await open(makeInvitation(), [])

    for (const name of [
      copy.resend,
      copy.revoke,
    ]) {
      expect(
        (
          await screen.findByRole('menuitem', {
            name,
          })
        ).getAttribute('aria-disabled'),
      ).toBe('true')
    }
  })
})
