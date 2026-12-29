// turystack:file-if sign_in_social
import type { z } from 'zod'

import type {
  userSocialIdentityProfileSchema,
  userSocialIdentityProviderSchema,
  userSocialIdentitySchema,
} from '@/entities/user-social-identity/user-social-identity.schema.js'

export type UserSocialIdentityProvider = z.infer<
  typeof userSocialIdentityProviderSchema
>

export type UserSocialIdentityProfile = z.infer<
  typeof userSocialIdentityProfileSchema
>

// What the person reads of a provider linked to their account.
export type LinkedSocialIdentity = Pick<
  z.infer<typeof userSocialIdentitySchema>,
  'created_at' | 'provider' | 'provider_email' | 'user_social_identity_id'
>

export type UserSocialIdentityLink = Pick<
  UserSocialIdentityProfile,
  'email' | 'id' | 'provider'
>
