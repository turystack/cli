// turystack:file-if company_invite_only
import type { Invitation } from '@/~sdk/types/invitation'

export type OrganizationInvitationDetailsProps = {
  invitation: Invitation
}

export type OrganizationInvitationSheetProps = {
  invitationId: Invitation['invitation_id'] | undefined
  onDismiss: () => void
  organizationId: string
}
