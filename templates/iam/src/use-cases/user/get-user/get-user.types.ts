import type { IamUserReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

export type GetUserInput = {
  user_id: User['user_id']
}

export type GetUserOptions = {
  reader: IamUserReader
}
