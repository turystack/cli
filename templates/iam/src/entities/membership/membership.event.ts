// turystack:file-if company
import { defineEvent, eventIdentifierSchema } from '@turystack/nestjs-events'

import {
  membershipEventDataSchema,
  membershipRoleChangedEventDataSchema,
} from '@/entities/membership/membership.schema.js'

const membershipEventSchema = membershipEventDataSchema
  .extend({
    identifier: eventIdentifierSchema,
  })
  .strict()

export const MembershipCreated = defineEvent('iam.membership_created', membershipEventSchema, {
  identifier: (membership) => [membership.membership_id],
})

export const MembershipRoleChanged = defineEvent(
  'iam.membership_role_changed',
  membershipRoleChangedEventDataSchema
    .extend({
      identifier: eventIdentifierSchema,
    })
    .strict(),
)

export const MembershipDeleted = defineEvent(
  'iam.membership_deleted',
  membershipEventSchema,
)
