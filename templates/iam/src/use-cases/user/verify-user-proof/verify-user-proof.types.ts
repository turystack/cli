import type { IamUserReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

// turystack:if sign_in_password
// The password's instant as it stood when the person proved themselves.
export type VerifyUserProofInput = Pick<User, 'password_changed_at' | 'user_id'>
// turystack:else
export type VerifyUserProofInput = Pick<User, 'user_id'>
// turystack:end

export type VerifyUserProofOptions = {
  reader: IamUserReader
}
