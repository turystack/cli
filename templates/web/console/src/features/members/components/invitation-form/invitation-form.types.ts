// turystack:if invite_link
import type { IssuedInvitation } from '@/~sdk/types/issued-invitation'
// turystack:else
import type { Invitation } from '@/~sdk/types/invitation'
// turystack:end

// turystack:if invite_send_choice
export type ContactKind = 'email' | 'phone'

// turystack:end
export type InvitationFormProps = {
  onCancel?: () => void
  onDirtyChange?: (dirty: boolean) => void
// turystack:if invite_link
  onInvited?: (invitation: IssuedInvitation) => void
// turystack:else
  onInvited?: (invitation: Invitation) => void
// turystack:end
}
