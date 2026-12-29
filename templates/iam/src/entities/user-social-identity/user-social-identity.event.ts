// turystack:file-if sign_in_social
import { defineEvent, eventIdentifierSchema } from '@turystack/nestjs-events'

import { userSocialIdentityEventDataSchema } from '@/entities/user-social-identity/user-social-identity.schema.js'

const userSocialIdentityEventSchema = userSocialIdentityEventDataSchema
  .extend({
    identifier: eventIdentifierSchema,
  })
  .strict()

export const UserSocialIdentityCreated = defineEvent('iam.user_social_identity_created', userSocialIdentityEventSchema, {
  identifier: (identity) => [identity.user_social_identity_id],
})

export const UserSocialIdentityDeleted = defineEvent('iam.user_social_identity_deleted', userSocialIdentityEventSchema, {
  identifier: (identity) => [identity.user_social_identity_id],
})
