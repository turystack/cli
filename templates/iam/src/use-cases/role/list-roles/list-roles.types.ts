import type { IamRoleReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { Organization } from '@/entities/organization/index.js'
import type { RoleListQuery } from '@/entities/role/index.js'

export type ListOrganizationRolesInput = {
  actor: Actor
  organization_id: Organization['organization_id']
  query: RoleListQuery
}

export type ListPlatformRolesInput = {
  actor: Actor
  organization_id?: undefined
  query: RoleListQuery
}

export type ListRolesInput = ListOrganizationRolesInput | ListPlatformRolesInput

export type ListRolesOptions = {
  reader: IamRoleReader
}
