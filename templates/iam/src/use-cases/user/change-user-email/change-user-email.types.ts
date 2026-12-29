// turystack:file-if email_proof
import type { IamUserReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

export type ChangeUserEmailInput = {
// turystack:if email_required
  email: User['email']
// turystack:else
  email: NonNullable<User['email']>
// turystack:end
  user_id: User['user_id']
}

export type ChangeUserEmailOptions = {
  reader: IamUserReader
}
