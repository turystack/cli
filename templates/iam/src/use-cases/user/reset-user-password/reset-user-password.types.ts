// turystack:file-if sign_in_password
import type { IamUserReader } from '@/database.readers.js'
import type { Password, User } from '@/entities/user/index.js'

export type ResetUserPasswordInput = {
  password: Password
// turystack:if email_verification && !sign_up_phone_code && phone_proof
  // Whether the code went to the address.
  proves_email: boolean
// turystack:end
  user_id: User['user_id']
}

export type ResetUserPasswordOptions = {
  reader: IamUserReader
}
