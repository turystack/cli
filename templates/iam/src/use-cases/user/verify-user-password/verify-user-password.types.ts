// turystack:file-if sign_in_password
import type { IamUserReader } from '@/database.readers.js'
// turystack:if phone_proof
import type { Password } from '@/entities/user/index.js'
// turystack:else
import type { Password, User } from '@/entities/user/index.js'
// turystack:end

export type VerifyUserPasswordInput = {
// turystack:if phone_proof
  // Address or number.
  identifier: string
// turystack:else
  email: User['email']
// turystack:end
  // An acceptance by password may come with none: refused like a wrong one, and not counted.
  password?: Password
}

export type VerifyUserPasswordOptions = {
  reader: IamUserReader
}
