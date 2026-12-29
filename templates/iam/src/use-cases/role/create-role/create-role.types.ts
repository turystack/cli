import type { IamRoleReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { Organization } from '@/entities/organization/index.js'
import type { Permission, PermissionKey } from '@/entities/permission/index.js'
// turystack:if content_inputs
import type { Role, RoleTexts } from '@/entities/role/index.js'
// turystack:else
import type { Role } from '@/entities/role/index.js'
// turystack:end

type CreateRoleFields = Pick<Role, 'name'> & {
  actor: Actor
  description?: Role['description']
  // The grants as the permission read found them: the keys asked and the profile keys of the role's kind.
  grants: readonly Pick<Permission, 'permission_id'>[]
  permissions: readonly PermissionKey[]
// turystack:if content_inputs
  // The name and the description in every language; without them, each language reads the ones above.
  texts?: RoleTexts
// turystack:end
}

export type CreateOrganizationRoleInput = CreateRoleFields & {
  kind?: undefined
  organization_id: Organization['organization_id']
}

export type CreatePlatformScopedRoleInput = CreateRoleFields & {
  kind: Role['kind']
  // The platform for a team role, none for a standard one, the customer for an exclusive one.
  organization: Pick<Organization, 'kind' | 'organization_id'> | null
}

export type CreateRoleInput =
  | CreateOrganizationRoleInput
  | CreatePlatformScopedRoleInput

export type CreateRoleOptions = {
  reader: IamRoleReader
}
