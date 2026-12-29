import type { IamRoleReader } from '@/database.readers.js'
import type { Role } from '@/entities/role/index.js'

export type GetShippedRoleInput = Pick<Role, 'key'>

export type GetShippedRoleOptions = {
  reader: IamRoleReader
}
