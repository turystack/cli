import type { IamRoleReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { Organization } from '@/entities/organization/index.js'
import type { Permission, PermissionKey } from '@/entities/permission/index.js'
// turystack:if content_inputs
import type { Role, RoleTexts } from '@/entities/role/index.js'
// turystack:else
import type { Role } from '@/entities/role/index.js'
// turystack:end

export type UpdateRoleInput = Pick<Role, 'role_id'> & {
  actor: Actor
  description?: Role['description']
  // Present with `permissions`: what the permission read found for them.
  grants?: readonly Pick<Permission, 'permission_id'>[]
  name?: Role['name']
  // Absent for the platform's operators, who reach every role.
  organization_id?: Organization['organization_id']
  permissions?: readonly PermissionKey[]
// turystack:if content_inputs
  // The name and the description in every language; absent, they stay as they are.
  texts?: RoleTexts
// turystack:end
}

export type UpdateRoleOptions = {
  reader: IamRoleReader
}
