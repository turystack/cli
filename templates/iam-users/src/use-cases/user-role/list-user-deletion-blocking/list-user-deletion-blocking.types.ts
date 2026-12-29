import type { IamUserRoleReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

export type ListUserDeletionBlockingInput = Pick<User, 'user_id'>

export type ListUserDeletionBlockingOptions = {
  reader: IamUserRoleReader
}
