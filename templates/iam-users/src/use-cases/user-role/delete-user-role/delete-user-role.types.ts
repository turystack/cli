import type { IamUserRoleReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { UserRole } from '@/entities/user-role/index.js'

export type DeleteUserRoleInput = Pick<UserRole, 'user_role_id'> & {
  actor: Actor
}

export type DeleteUserRoleOptions = {
  reader: IamUserRoleReader
}
