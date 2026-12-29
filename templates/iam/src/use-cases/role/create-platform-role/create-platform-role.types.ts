import type { IamRoleReader } from '@/database.readers.js'
import type { Organization } from '@/entities/organization/index.js'
import type { Permission, PermissionKey } from '@/entities/permission/index.js'
import type { Role } from '@/entities/role/index.js'
import type { User } from '@/entities/user/index.js'

export type CreatePlatformRoleInput = Pick<Role, 'name'> & {
  // Who the role is written for, on its audit column and its grants': whoever removes them finds it.
  created_by: User['user_id']
  // The grants as the permission read found them, one per key.
  grants: readonly Pick<Permission, 'permission_id'>[]
  organization_id: Organization['organization_id']
  // Exactly what the role grants: platform keys only, no profile pair added.
  permissions: readonly PermissionKey[]
}

export type CreatePlatformRoleOptions = {
  reader: IamRoleReader
}
