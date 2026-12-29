// turystack:file-if phone_proof
import type { IamUserReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

export type ChangeUserPhoneInput = {
  phone: NonNullable<User['phone']>
  user_id: User['user_id']
}

export type ChangeUserPhoneOptions = {
  reader: IamUserReader
}
