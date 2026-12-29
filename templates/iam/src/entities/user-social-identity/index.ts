// turystack:file-if sign_in_social
export { UserSocialIdentity } from '@/entities/user-social-identity/user-social-identity.entity.js'
export { mockUserSocialIdentity, mockUserSocialIdentityProfile } from '@/entities/user-social-identity/user-social-identity.mock.js'
export {
  userSocialIdentityEventDataSchema,
  userSocialIdentityProfileSchema,
  userSocialIdentityProviderSchema,
  userSocialIdentitySchema,
} from '@/entities/user-social-identity/user-social-identity.schema.js'
export type {
  LinkedSocialIdentity,
  UserSocialIdentityLink,
  UserSocialIdentityProfile,
  UserSocialIdentityProvider,
} from '@/entities/user-social-identity/user-social-identity.types.js'
export {
  UserSocialIdentityCreated,
  UserSocialIdentityDeleted,
} from '@/entities/user-social-identity/user-social-identity.event.js'
