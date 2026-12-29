import type { IamInvitationReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { Invitation } from '@/entities/invitation/index.js'
import type { Organization } from '@/entities/organization/index.js'
import type { Role } from '@/entities/role/index.js'
// turystack:if invite_email || invite_whatsapp
import type { User } from '@/entities/user/index.js'
// turystack:end
// turystack:if workspaces
import type { Workspace } from '@/entities/workspace/index.js'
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
  // Whether the address already holds a membership in the organization.
  already_member: boolean
// turystack:if invite_email || invite_whatsapp
  locale: User['locale']
// turystack:end
  organization: Pick<Organization, 'name' | 'organization_id'>
  role: Pick<Role, 'key' | 'name' | 'role_id'> & {
    keys: readonly string[]
  }
// turystack:if workspaces
  workspace: Pick<Workspace, 'name' | 'workspace_id'> | null
// turystack:end
}

export type CreateInvitationOptions = {
  reader: IamInvitationReader
}
