// turystack:file-if email_verification
import type { IamUserReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

export type VerifyUserEmailInput = {
// turystack:if email_verification && !sign_up_phone_code
  // The proof did not come from the password, set before anyone proved the address: it is dropped with it.
  drop_password?: boolean
// turystack:end
  user_id: User['user_id']
}

export type VerifyUserEmailOptions = {
  reader: IamUserReader
}
