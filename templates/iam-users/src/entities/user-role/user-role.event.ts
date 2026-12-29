import { defineEvent, eventIdentifierSchema } from '@turystack/nestjs-events'

import {
  userRoleChangedEventDataSchema,
  userRoleEventDataSchema,
} from '@/entities/user-role/user-role.schema.js'

const userRoleEventSchema = userRoleEventDataSchema
  .extend({
    identifier: eventIdentifierSchema,
  })
  .strict()

export const UserRoleCreated = defineEvent('iam.user_role_created', userRoleEventSchema, {
  identifier: (userRole) => [userRole.user_role_id],
})

export const UserRoleChanged = defineEvent(
  'iam.user_role_changed',
  userRoleChangedEventDataSchema
    .extend({
      identifier: eventIdentifierSchema,
    })
    .strict(),
)

export const UserRoleDeleted = defineEvent(
  'iam.user_role_deleted',
  userRoleEventSchema,
)
