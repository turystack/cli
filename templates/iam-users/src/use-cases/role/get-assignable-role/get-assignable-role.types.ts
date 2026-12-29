import type { IamRoleReader } from '@/database.readers.js'
import type { Role } from '@/entities/role/index.js'

export type GetAssignableRoleInput = Pick<Role, 'role_id'>

export type GetAssignableRoleOptions = {
  reader: IamRoleReader
}
