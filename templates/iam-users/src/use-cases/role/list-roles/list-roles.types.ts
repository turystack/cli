import type { IamRoleReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { RoleListQuery } from '@/entities/role/index.js'

export type ListRolesInput = {
  actor: Actor
  query: RoleListQuery
}

export type ListRolesOptions = {
  reader: IamRoleReader
}
