// turystack:file-if sign_in_social
import type { z } from 'zod'

import { Entity, EntityOf } from '@turystack/entity'


import { userSocialIdentitySchema } from '@/entities/user-social-identity/user-social-identity.schema.js'
import type { UserSocialIdentityLink } from '@/entities/user-social-identity/user-social-identity.types.js'

type Row = z.infer<typeof userSocialIdentitySchema>

@Entity('iam.user_social_identity')
export class UserSocialIdentity extends EntityOf(userSocialIdentitySchema) {
  static linkOf(
    userId: Row['user_id'],
    profile: UserSocialIdentityLink,
  ): Pick<Row, 'provider' | 'provider_email' | 'provider_user_id' | 'user_id'> {
    return {
      provider: profile.provider,
      provider_email: profile.email,
      provider_user_id: profile.id,
      user_id: userId,
    }
  }
}
