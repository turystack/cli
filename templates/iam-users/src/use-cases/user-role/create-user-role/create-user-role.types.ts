import type { IamUserRoleReader } from '@/database.readers.js'
import type { Role } from '@/entities/role/index.js'
import type { UserRole } from '@/entities/user-role/index.js'

export type CreateUserRoleInput = Pick<UserRole, 'user_id'> & {
  role: Pick<Role, 'audience' | 'role_id'>
}

export type CreateUserRoleOptions = {
  reader: IamUserRoleReader
}
