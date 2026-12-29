// turystack:file-if company_invite_only
import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { MailIcon } from '@turystack/react-icons'
import {
  Avatar,
  DateText,
  DescriptionList,
  Flex,
  Identity,
  Loaded,
  Sheet,
} from '@turystack/react-ui'

import type {
  OrganizationInvitationDetailsProps,
  OrganizationInvitationSheetProps,
} from './organization-invitation-sheet.types'
import {
  ApplicationReadFailure,
// turystack:if invite_to_email && invite_to_phone
  contactOfInvitation,
// turystack:end
  InvitationStatus,
  // turystack:if !localized_content
  useRoleText,
  // turystack:end
} from '__SCOPE__/web-ui'
import { useGetOrganizationInvitation } from '@/~sdk/organization/get-organization-invitation'

function OrganizationInvitationDetails({
  invitation,
}: OrganizationInvitationDetailsProps) {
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

export function OrganizationInvitationSheet({
  invitationId,
  onDismiss,
  organizationId,
}: OrganizationInvitationSheetProps) {
  const t = useTranslations('iam.invitations')
  const query = useGetOrganizationInvitation({
    invitation_id: invitationId,
    organization_id: organizationId,
  })
  const outcome = useDataOutcome({
    query,
  })

  return (
    <Sheet onChange={onDismiss} open={invitationId !== undefined} size="md">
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
          {(invitation) => (
            <OrganizationInvitationDetails invitation={invitation} />
          )}
        </Loaded>
      </Sheet.Body>
    </Sheet>
  )
}
