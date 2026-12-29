import type { IamPermissionReader } from '@/database.readers.js'
import type { Role } from '@/entities/role/index.js'

export type GetRoleKeysInput = Pick<Role, 'role_id'>

export type GetRoleKeysOptions = {
  reader: IamPermissionReader
}
