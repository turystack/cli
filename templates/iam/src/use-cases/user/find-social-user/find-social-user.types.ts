// turystack:file-if sign_in_social
import type { IamUserSocialIdentityReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'
import type { UserSocialIdentityProfile } from '@/entities/user-social-identity/index.js'

export type FindSocialUserInput = UserSocialIdentityProfile

export type FoundSocialUser = {
  linkNeeded: boolean
  user: User
}

export type FindSocialUserOptions = {
  reader: IamUserSocialIdentityReader
}
