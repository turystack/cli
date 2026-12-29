import type { IamUserRoleReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { UserRole } from '@/entities/user-role/index.js'

export type GetUserRoleInput = Pick<UserRole, 'user_role_id'> & {
  actor: Actor
}

export type GetUserRoleOptions = {
  reader: IamUserRoleReader
}
