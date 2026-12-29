import type { IamUserRoleReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { UserRole } from '@/entities/user-role/index.js'

export type GetUserRoleImpactInput = Pick<UserRole, 'user_role_id'> & {
  action: 'delete'
  actor: Actor
}

export type GetUserRoleImpactOptions = {
  reader: IamUserRoleReader
}
