// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { Membership } from '@/entities/membership/index.js'
import type { Role } from '@/entities/role/index.js'

export type ChangeMembershipRoleInput = Pick<
  Membership,
  'membership_id' | 'organization_id'
> & {
  actor: Actor
  // The role it moves to, as the role's own read proved it assignable here.
  role: Pick<Role, 'key' | 'organization_id' | 'role_id'> & {
    keys: readonly string[]
  }
}

export type ChangeMembershipRoleOptions = {
  reader: IamMembershipReader
}
