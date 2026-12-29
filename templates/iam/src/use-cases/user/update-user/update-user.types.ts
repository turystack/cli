import type { IamUserReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

export type UpdateUserInput = {
  avatar_url?: User['avatar_url']
// turystack:if email && !email_proof
  email?: User['email']
// turystack:end
  locale?: User['locale']
  name?: User['name']
// turystack:if phone && !phone_proof
  phone?: User['phone']
// turystack:end
  time_zone?: User['time_zone']
  user_id: User['user_id']
}

export type UpdateUserOptions = {
  reader: IamUserReader
}
