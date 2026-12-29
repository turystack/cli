import type { IamInvitationReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'
import type { Invitation } from '@/entities/invitation/index.js'
// turystack:if invite_email || invite_whatsapp
import type { User } from '@/entities/user/index.js'
// turystack:end

export type RenewInvitationInput = Pick<
  Invitation,
  'invitation_id' | 'organization_id'
> & {
  actor: Actor
// turystack:if invite_email || invite_whatsapp
  // The invitee's own language when they already have an account.
  locale: User['locale']
// turystack:end
}

export type RenewInvitationOptions = {
  reader: IamInvitationReader
}
