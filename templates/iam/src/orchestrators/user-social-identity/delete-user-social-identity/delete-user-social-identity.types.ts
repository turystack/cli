// turystack:file-if sign_in_social
import type { ReaderOf } from '@turystack/nestjs-context'

import type { UserSocialIdentity } from '@/entities/user-social-identity/index.js'

export type DeleteUserSocialIdentityOrchestratorInput = Pick<
  UserSocialIdentity,
  'user_id' | 'user_social_identity_id'
>

export type DeleteUserSocialIdentityOrchestratorOptions = {
  reader: ReaderOf<'person'>
}
