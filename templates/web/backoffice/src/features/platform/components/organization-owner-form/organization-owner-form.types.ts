// turystack:file-if company_invite_only
// turystack:if invite_link
import type { IssuedInvitation } from '@/~sdk/types/issued-invitation'
// turystack:else
import type { Invitation } from '@/~sdk/types/invitation'
// turystack:end
import type { PlatformOrganization } from '@/~sdk/types/platform-organization'

// turystack:if invite_link
export type OwnerInvitation = IssuedInvitation
// turystack:else
export type OwnerInvitation = Invitation
// turystack:end

// turystack:if invite_send_choice
export type ContactKind = 'email' | 'phone'

// turystack:end
export type OrganizationOwnerFormProps = {
  onCancel: () => void
  onDirtyChange: (dirty: boolean) => void
  onInvited: (invitation: OwnerInvitation) => void
  // The organization that awaits its owner; absent, the form creates one.
  organization?: PlatformOrganization
}
