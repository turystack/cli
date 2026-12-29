// turystack:file-if sign_in_password
import type { IamUserReader } from '@/database.readers.js'
import type { Password, User } from '@/entities/user/index.js'

export type ChangeUserPasswordInput = {
  current_password?: Password
  password: Password
  user_id: User['user_id']
}

export type ChangeUserPasswordOptions = {
  reader: IamUserReader
}
