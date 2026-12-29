import type { IamRoleReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { Role } from '@/entities/role/index.js'

export type DeleteRoleInput = Pick<Role, 'role_id'> & {
  actor: Actor
}

export type DeleteRoleOptions = {
  reader: IamRoleReader
}
