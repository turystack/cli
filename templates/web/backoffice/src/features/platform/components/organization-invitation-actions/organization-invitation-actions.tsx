// turystack:file-if company_invite_only
// turystack:if invite_link
import { useState } from 'react'
// turystack:end
import { useTranslations } from 'use-intl'

import { useDisclosure } from '@turystack/react-hooks'
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { EyeIcon, SendIcon, XCircleIcon } from '@turystack/react-icons'
import { ActionMenu, Confirm, toast } from '@turystack/react-ui'

import type {
  OrganizationInvitationActionsProps,
  OrganizationInvitationDialogProps,
} from './organization-invitation-actions.types'
import {
// turystack:if invite_to_email && invite_to_phone
  contactOfInvitation,
// turystack:end
// turystack:if invite_link
  InvitationLinkDialog,
// turystack:end
  reportError,
  usePermissionReason,
} from '__SCOPE__/web-ui'
import { resendOrganizationInvitation } from '@/~sdk/organization/resend-organization-invitation'
import { revokeOrganizationInvitation } from '@/~sdk/organization/revoke-organization-invitation'
import { offeredActions } from '@/support/action-offer/action-offer'

function useRefusal() {
  const errorText = useErrorText()

  return function refusalOf(error: unknown): Error {
    const unexpected = isUnexpected(error)

    if (unexpected) {
      reportError(error)
    }

    return new Error(errorText(error))
  }
}

function OrganizationInvitationResendDialog({
  invitation,
  onClose,
  open,
  organizationId,
}: OrganizationInvitationDialogProps) {
  const t = useTranslations('iam.invitations')
  const refusalOf = useRefusal()
// turystack:if invite_link
  const [link, setLink] = useState<string>()
// turystack:end

  async function handleConfirm() {
    try {
// turystack:if invite_link
      const invitationIssued = await resendOrganizationInvitation.fetch({
        invitation_id: invitation.invitation_id,
        organization_id: organizationId,
      })

      setLink(invitationIssued.link)
// turystack:else
      await resendOrganizationInvitation.fetch({
        invitation_id: invitation.invitation_id,
        organization_id: organizationId,
      })
// turystack:end
    } catch (error) {
      throw refusalOf(error)
    }
// turystack:if invite_email || invite_whatsapp

    toast.success(
      t('resent', {
        contact: __INVITATION_CONTACT__,
      }),
    )
// turystack:end
  }

// turystack:if invite_link
  function handleDone() {
    setLink(undefined)
  }

// turystack:end
  return (
// turystack:if invite_link
    <>
// turystack:end
      <Confirm
        confirmText={t('resend')}
        description={t('resendDescription')}
        onClose={onClose}
        onConfirm={handleConfirm}
        open={open}
        title={t('resendTitle', {
          contact: __INVITATION_CONTACT__,
        })}
      />
// turystack:if invite_link
      <InvitationLinkDialog link={link} onClose={handleDone} />
    </>
// turystack:end
  )
}

function OrganizationInvitationRevokeDialog({
  invitation,
  onClose,
  open,
  organizationId,
}: OrganizationInvitationDialogProps) {
  const t = useTranslations('iam.invitations')
  const refusalOf = useRefusal()

  async function handleConfirm() {
    try {
      await revokeOrganizationInvitation.fetch({
        invitation_id: invitation.invitation_id,
        organization_id: organizationId,
      })
    } catch (error) {
      throw refusalOf(error)
    }

    toast.success(
      t('revoked', {
        contact: __INVITATION_CONTACT__,
      }),
    )
  }

  return (
    <Confirm
      confirmProps={{
        variant: 'destructive',
      }}
      confirmText={t('revoke')}
      description={t('revokeDescription')}
      onClose={onClose}
      onConfirm={handleConfirm}
      open={open}
      title={t('revokeTitle', {
        contact: __INVITATION_CONTACT__,
      })}
    />
  )
}

export function OrganizationInvitationActions({
  invitation,
  onView,
  organizationId,
}: OrganizationInvitationActionsProps) {
  const t = useTranslations('iam.invitations')
  const tApp = useTranslations('app.actions')
  const errorText = useErrorText()
  const resending = useDisclosure()
  const revoking = useDisclosure()
  const resend = usePermissionReason([
    'backoffice:organization_invitation.resend',
  ])
  const revoke = usePermissionReason([
    'backoffice:organization_invitation.revoke',
  ])

  return (
    <>
      <ActionMenu
        actions={offeredActions([
          {
            id: 'view',
            label: tApp('viewDetails'),
            leftSection: <EyeIcon size={16} />,
            onSelect: () => onView(invitation),
          },
          {
            disabledReason:
              resend.reason ?? errorText.reasonOf(invitation.can.resend),
            id: 'resend',
            label: t('resend'),
            leftSection: <SendIcon size={16} />,
            onSelect: resending.on,
            verdict: invitation.can.resend,
          },
          {
            disabledReason:
              revoke.reason ?? errorText.reasonOf(invitation.can.revoke),
            divided: true,
            id: 'revoke',
            label: t('revoke'),
            leftSection: <XCircleIcon size={16} />,
            onSelect: revoking.on,
            variant: 'destructive',
            verdict: invitation.can.revoke,
          },
        ])}
        ariaLabel={tApp('optionsOf', {
          name: __INVITATION_CONTACT__,
        })}
      />
      <OrganizationInvitationResendDialog
        invitation={invitation}
        onClose={resending.off}
        open={resending.value}
        organizationId={organizationId}
      />
      <OrganizationInvitationRevokeDialog
        invitation={invitation}
        onClose={revoking.off}
        open={revoking.value}
        organizationId={organizationId}
      />
    </>
  )
}
