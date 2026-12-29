import type { IamRoleReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { Organization } from '@/entities/organization/index.js'
import type { Role } from '@/entities/role/index.js'

export type DeleteRoleInput = Pick<Role, 'role_id'> & {
  actor: Actor
  // Absent for the platform's operators, who reach every role.
  organization_id?: Organization['organization_id']
}

export type DeleteRoleOptions = {
  reader: IamRoleReader
}
