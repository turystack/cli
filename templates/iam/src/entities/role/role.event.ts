import { defineEvent, eventIdentifierSchema } from '@turystack/nestjs-events'

import {
  roleEventDataSchema,
  roleUpdatedEventDataSchema,
} from '@/entities/role/role.schema.js'

const roleEventSchema = roleEventDataSchema
  .extend({
    identifier: eventIdentifierSchema,
  })
  .strict()

export const RoleCreated = defineEvent('iam.role_created', roleEventSchema, {
  identifier: (role) => [role.role_id],
})

export const RoleUpdated = defineEvent(
  'iam.role_updated',
  roleUpdatedEventDataSchema
    .extend({
      identifier: eventIdentifierSchema,
    })
    .strict(),
)

export const RoleDeleted = defineEvent('iam.role_deleted', roleEventSchema)
