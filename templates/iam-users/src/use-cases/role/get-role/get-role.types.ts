import type { IamRoleReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { Role } from '@/entities/role/index.js'

export type GetRoleInput = Pick<Role, 'role_id'> & {
  actor: Actor
}

export type GetRoleOptions = {
  reader: IamRoleReader
}
