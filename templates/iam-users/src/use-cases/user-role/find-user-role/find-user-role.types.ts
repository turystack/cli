import type { IamUserRoleReader } from '@/database.readers.js'
import type { UserRole } from '@/entities/user-role/index.js'

export type FindUserRoleInput = Pick<UserRole, 'audience' | 'user_id'>

export type FindUserRoleOptions = {
  reader: IamUserRoleReader
}
