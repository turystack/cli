// turystack:file-if sign_in_social
import type { IamUserSocialIdentityReader } from '@/database.readers.js'
import type { UserSocialIdentity } from '@/entities/user-social-identity/index.js'

export type DeleteUserSocialIdentityInput = Pick<
  UserSocialIdentity,
  'user_social_identity_id'
>

export type DeleteUserSocialIdentityOptions = {
  reader: IamUserSocialIdentityReader
}
