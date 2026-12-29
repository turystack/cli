import { useQueryClient } from '@tanstack/react-query'
// turystack:if invite_link
import { useState } from 'react'
// turystack:end
import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { MailIcon } from '@turystack/react-icons'
import {
  Avatar,
  Confirm,
  DateText,
  DescriptionList,
  Flex,
  Identity,
  Loaded,
  Sheet,
  toast,
} from '@turystack/react-ui'

import {
  ApplicationReadFailure,
// turystack:if invite_to_email && invite_to_phone
  contactOfInvitation,
// turystack:end
// turystack:if invite_link
  InvitationLinkDialog,
// turystack:end
  permittedOutcomeOf,
  reportError,
  usePermissionReason,
  // turystack:if !localized_content
  useRoleText,
  // turystack:end
} from '__SCOPE__/web-ui'
import {
  getInvitation,
  useGetInvitation,
} from '@/~sdk/invitation/get-invitation'
import { resendInvitation } from '@/~sdk/invitation/resend-invitation'
import { revokeInvitation } from '@/~sdk/invitation/revoke-invitation'
import type { Invitation } from '@/~sdk/types/invitation'
import type {
  InvitationDetailsProps,
  InvitationDialogProps,
  InvitationSheetProps,
  InvitationWrite,
} from '@/features/members/components/invitation-sheet/invitation-sheet.types'
import { InvitationStatus } from '@/features/members/components/invitation-status/invitation-status'
import { NEW_INVITATION } from '@/features/members/support/members/members.constants'

function useInvitationChange() {
  const errorText = useErrorText()
  const queryClient = useQueryClient()

  return async function change<Written extends Invitation>(
    write: InvitationWrite<Written>,
  ): Promise<Written> {
    let changed: Written

    try {
      changed = await write()
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
      }

      throw new Error(errorText(error))
    }

    queryClient.setQueryData(
      getInvitation.key({
        invitation_id: changed.invitation_id,
      }),
      changed,
    )

    return changed
  }
}

export function InvitationResendDialog({
  invitation,
  onClose,
  open,
}: InvitationDialogProps) {
  const t = useTranslations('iam.invitations')
  const change = useInvitationChange()
// turystack:if invite_link
  const [link, setLink] = useState<string>()
// turystack:end

  async function handleConfirm() {
// turystack:if invite_link
    const invitationIssued = await change(() =>
// turystack:else
    await change(() =>
// turystack:end
      resendInvitation.fetch({
        invitation_id: invitation.invitation_id,
      }),
    )
// turystack:if invite_link
    setLink(invitationIssued.link)
// turystack:end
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

  return (
    <>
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
      <InvitationLinkDialog link={link} onClose={handleDone} />
    </>
  )
// turystack:else
  return (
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
  )
// turystack:end
}

export function InvitationRevokeDialog({
  invitation,
  onClose,
  open,
}: InvitationDialogProps) {
  const t = useTranslations('iam.invitations')
  const change = useInvitationChange()

  async function handleConfirm() {
    await change(() =>
      revokeInvitation.fetch({
        invitation_id: invitation.invitation_id,
      }),
    )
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

function InvitationDetails({ invitation }: InvitationDetailsProps) {
  const t = useTranslations('iam.invitations')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end

  return (
    <Flex align="stretch" direction="column" gap="lg">
      <Identity
        media={
          <Avatar alt="" size="md">
            <MailIcon size={16} />
          </Avatar>
        }
        title={__INVITATION_CONTACT__}
      />
      <DescriptionList
        columns={2}
        items={[
          {
            key: 'status',
            label: t('statusLabel'),
            value: <InvitationStatus status={invitation.status} />,
          },
          {
            key: 'role',
            label: t('role'),
            // turystack:if localized_content
            value: invitation.role.name,
            // turystack:else
            value: nameOf(invitation.role),
            // turystack:end
          },
          // turystack:if workspaces
          {
            key: 'scope',
            label: t('scope'),
            value: invitation.workspace?.name ?? t('wholeOrganization'),
          },
          // turystack:end
          {
            key: 'sent',
            label: t('sent'),
            value: (
              <DateText
                inheritColor
                size="inherit"
                value={invitation.created_at}
                variant="timestamp"
              />
            ),
          },
          {
            key: 'expires',
            label: t('expires'),
            value: (
              <DateText
                inheritColor
                size="inherit"
                value={invitation.expires_at}
                variant="timestamp"
              />
            ),
          },
        ]}
      />
    </Flex>
  )
}

export function InvitationSheet({
  invitation,
  onDismiss,
}: InvitationSheetProps) {
  const t = useTranslations('iam.invitations')
  const opened = invitation === NEW_INVITATION ? undefined : invitation
  const read = usePermissionReason([
    'console:member.read',
  ])
  const query = useGetInvitation(
    {
      invitation_id: opened,
    },
    {
      enabled: read.enabled,
    },
  )
  const outcome = permittedOutcomeOf(
    read,
    useDataOutcome({
      query,
    }),
  )

  return (
    <Sheet onChange={onDismiss} open={opened !== undefined} size="md">
      <Sheet.Header bordered closable>
        <Sheet.Header.Title>{t('invitation')}</Sheet.Header.Title>
        <Sheet.Header.Description>
          {t('invitationDescription')}
        </Sheet.Header.Description>
      </Sheet.Header>
      <Sheet.Body>
        <Loaded
          errorSection={
            outcome.status === 'error' ? (
              <ApplicationReadFailure
                error={outcome.error}
                onRetry={outcome.retry}
              />
            ) : undefined
          }
          outcome={outcome}
          size="sm"
        >
          {(details) => <InvitationDetails invitation={details} />}
        </Loaded>
      </Sheet.Body>
    </Sheet>
  )
}
