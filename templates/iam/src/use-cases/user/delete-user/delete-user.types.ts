import type { IamUserReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

export type DeleteUserInput = Pick<User, 'user_id'>

export type DeleteUserOptions = {
  reader: IamUserReader
}
