import type { IamRoleReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { Permission, PermissionKey } from '@/entities/permission/index.js'
// turystack:if content_inputs
import type { Role, RoleTexts } from '@/entities/role/index.js'
// turystack:else
import type { Role } from '@/entities/role/index.js'
// turystack:end

export type CreateRoleInput = Pick<Role, 'name'> & {
  actor: Actor
  description?: Role['description']
  // The grants as the permission read found them: the keys asked and the account keys every role holds.
  grants: readonly Pick<Permission, 'permission_id'>[]
  permissions: readonly PermissionKey[]
// turystack:if content_inputs
  // The name and the description in every language; without them, each language reads the ones above.
  texts?: RoleTexts
// turystack:end
}

export type CreateRoleOptions = {
  reader: IamRoleReader
}
