import type { IamUserRoleReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { UserRole } from '@/entities/user-role/index.js'
import type { Role } from '@/entities/role/index.js'

export type ChangeUserRoleInput = Pick<UserRole, 'user_role_id'> & {
  actor: Actor
  // The role it moves to, as the role's own read proved it assignable.
  role: Pick<Role, 'key' | 'role_id'> & {
    keys: readonly string[]
  }
}

export type ChangeUserRoleOptions = {
  reader: IamUserRoleReader
}
