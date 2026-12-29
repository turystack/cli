import type { IamRoleReader } from '@/database.readers.js'
import type { Organization } from '@/entities/organization/index.js'
import type { Role } from '@/entities/role/index.js'

export type GetAssignableRoleInput = Pick<Role, 'role_id'> & {
  organization_id: Organization['organization_id']
}

export type GetAssignableRoleOptions = {
  reader: IamRoleReader
}
