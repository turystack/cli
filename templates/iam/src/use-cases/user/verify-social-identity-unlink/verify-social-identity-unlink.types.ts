// turystack:file-if sign_in_social
import type { IamUserReader } from '@/database.readers.js'
import type { UserSocialIdentity } from '@/entities/user-social-identity/index.js'

export type VerifySocialIdentityUnlinkInput = Pick<
  UserSocialIdentity,
  'user_id' | 'user_social_identity_id'
>

export type VerifySocialIdentityUnlinkOptions = {
  reader: IamUserReader
}
