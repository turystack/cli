// turystack:file-if email_proof && sign_in_social
import type { IamUserSocialIdentityReader } from '@/database.readers.js'
import type { UserSocialIdentityLink } from '@/entities/user-social-identity/index.js'
import type { User } from '@/entities/user/index.js'

export type CreateUserSocialIdentityInput = {
  profile: UserSocialIdentityLink
  user_id: User['user_id']
}

export type CreateUserSocialIdentityOptions = {
  reader: IamUserSocialIdentityReader
}
