import type { IamUserReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

export type ListUserContactsByIdsInput = {
  user_ids: readonly User['user_id'][]
}

// turystack:if email && phone
export type UserContact = Pick<User, 'email' | 'locale' | 'phone' | 'user_id'>
// turystack:end
// turystack:if email && !phone
export type UserContact = Pick<User, 'email' | 'locale' | 'user_id'>
// turystack:end
// turystack:if !email
export type UserContact = Pick<User, 'locale' | 'phone' | 'user_id'>
// turystack:end

export type ListUserContactsByIdsOptions = {
  reader: IamUserReader
}
