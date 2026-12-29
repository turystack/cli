// turystack:file-if contact_claim
import type { IamUserReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

export type VerifyUserContactInput = {
// turystack:if email_proof && phone_proof
  channel: 'email' | 'phone'
// turystack:end
  user_id: User['user_id']
}

export type VerifyUserContactOptions = {
  reader: IamUserReader
}
