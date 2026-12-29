import type { IamUserRoleReader } from '@/database.readers.js'
import type { UserRole } from '@/entities/user-role/index.js'

export type DeleteUserRolesInput = Pick<UserRole, 'user_id'>

export type DeleteUserRolesOptions = {
  reader: IamUserRoleReader
}
