import { defineEvent, eventIdentifierSchema } from '@turystack/nestjs-events'

import {
  userEventDataSchema,
  userUpdatedEventDataSchema,
} from '@/entities/user/user.schema.js'

const userEventSchema = userEventDataSchema
  .extend({
    identifier: eventIdentifierSchema,
  })
  .strict()

export const UserCreated = defineEvent('iam.user_created', userEventSchema, {
  identifier: (user) => [user.user_id],
})

export const UserDeleted = defineEvent('iam.user_deleted', userEventSchema)

export const UserUpdated = defineEvent(
  'iam.user_updated',
  userUpdatedEventDataSchema
    .extend({
      identifier: eventIdentifierSchema,
    })
    .strict(),
)

// turystack:if email_proof
export const UserEmailChanged = defineEvent(
  'iam.user_email_changed',
  userEventSchema,
)

// turystack:end
// turystack:if email_verification || contact_claim && email_proof
export const UserEmailVerified = defineEvent(
  'iam.user_email_verified',
  userEventSchema,
)

// turystack:end
// turystack:if phone_proof
export const UserPhoneChanged = defineEvent(
  'iam.user_phone_changed',
  userEventSchema,
)

// turystack:end
// turystack:if contact_claim && phone_proof
export const UserPhoneVerified = defineEvent(
  'iam.user_phone_verified',
  userEventSchema,
)

// turystack:end
// turystack:if sign_in_password
export const UserPasswordChanged = defineEvent(
  'iam.user_password_changed',
  userEventSchema,
)

// turystack:end
export const UserLastSignInChanged = defineEvent(
  'iam.user_last_sign_in_changed',
  userEventSchema,
)

// turystack:if sign_in_password
export const UserSignInFailed = defineEvent(
  'iam.user_sign_in_failed',
  userEventSchema,
)

// turystack:end
// turystack:if sign_in_password
export const UserSignInUnlocked = defineEvent(
  'iam.user_sign_in_unlocked',
  userEventSchema,
)

// turystack:end