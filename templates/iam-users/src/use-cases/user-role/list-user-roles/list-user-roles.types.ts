import type { IamUserRoleReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { MemberListQuery } from '@/entities/user-role/index.js'

// The team, with what the actor may do to each.
export type ListUserRolesInput = {
  actor: Actor
  query: MemberListQuery
}

export type ListUserRolesOptions = {
  reader: IamUserRoleReader
}
