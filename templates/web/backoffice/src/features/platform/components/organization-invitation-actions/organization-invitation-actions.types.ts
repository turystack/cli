// turystack:file-if company_invite_only
import type { ConfirmProps } from '@turystack/react-ui'

import type { Invitation } from '@/~sdk/types/invitation'

export type OrganizationInvitationRow = Invitation

export type OrganizationInvitationActionsProps = {
  invitation: OrganizationInvitationRow
  onView: (invitation: OrganizationInvitationRow) => void
  organizationId: string
}

export type OrganizationInvitationDialogProps = Omit<
  OrganizationInvitationActionsProps,
  'onView'
> &
  Pick<ConfirmProps, 'onClose' | 'open'>
