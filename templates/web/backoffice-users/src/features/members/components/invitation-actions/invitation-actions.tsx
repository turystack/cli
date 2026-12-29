import { useTranslations } from 'use-intl'

import { useDisclosure } from '@turystack/react-hooks'
import { useErrorText } from '@turystack/react-i18n'
import { EyeIcon, SendIcon, XCircleIcon } from '@turystack/react-icons'
import { ActionMenu } from '@turystack/react-ui'

// turystack:if invite_to_email && invite_to_phone
import { contactOfInvitation, usePermissionReason } from '__SCOPE__/web-ui'
// turystack:else
import { usePermissionReason } from '__SCOPE__/web-ui'
// turystack:end
import type { InvitationActionsProps } from '@/features/members/components/invitation-actions/invitation-actions.types'
import {
  InvitationResendDialog,
  InvitationRevokeDialog,
} from '@/features/members/components/invitation-sheet/invitation-sheet'
import { offeredActions } from '@/support/action-offer/action-offer'

export function InvitationActions({
  invitation,
  onView,
}: InvitationActionsProps) {
  const t = useTranslations('iam.invitations')
  const tApp = useTranslations('app.actions')
  const errorText = useErrorText()
  const resending = useDisclosure()
  const revoking = useDisclosure()
  const resend = usePermissionReason([
    'backoffice:invitation.resend',
  ])
  const revoke = usePermissionReason([
    'backoffice:invitation.revoke',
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
      <InvitationResendDialog
        invitation={invitation}
        onClose={resending.off}
        open={resending.value}
      />
      <InvitationRevokeDialog
        invitation={invitation}
        onClose={revoking.off}
        open={revoking.value}
      />
    </>
  )
}
