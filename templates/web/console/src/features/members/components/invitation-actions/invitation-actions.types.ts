import type { Invitation } from '@/~sdk/types/invitation'

export type InvitationActionsProps = {
  invitation: Invitation
  onView: (invitation: Invitation) => void
}
