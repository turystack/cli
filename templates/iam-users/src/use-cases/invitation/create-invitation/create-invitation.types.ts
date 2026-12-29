import type { IamInvitationReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { Invitation } from '@/entities/invitation/index.js'
import type { Role } from '@/entities/role/index.js'
// turystack:if invite_email || invite_whatsapp
import type { User } from '@/entities/user/index.js'
// turystack:end

// turystack:if invite_to_email && !invite_to_phone
export type CreateInvitationInput = Pick<Invitation, 'email'> & {
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
export type CreateInvitationInput = Pick<Invitation, 'phone'> & {
// turystack:end
// turystack:if invite_to_email && invite_to_phone
export type CreateInvitationInput = {
  email?: NonNullable<Invitation['email']>
  phone?: NonNullable<Invitation['phone']>
// turystack:end
  actor: Actor
  // Whether the address is already on the team.
  already_member: boolean
// turystack:if invite_email || invite_whatsapp
  locale: User['locale']
// turystack:end
  role: Pick<Role, 'key' | 'name' | 'role_id'> & {
    keys: readonly string[]
  }
}

export type CreateInvitationOptions = {
  reader: IamInvitationReader
}
