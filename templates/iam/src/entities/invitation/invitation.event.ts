import { defineEvent, eventIdentifierSchema } from '@turystack/nestjs-events'

import { invitationEventDataSchema } from '@/entities/invitation/invitation.schema.js'

const invitationEventSchema = invitationEventDataSchema
  .extend({
    identifier: eventIdentifierSchema,
  })
  .strict()

export const InvitationCreated = defineEvent('iam.invitation_created', invitationEventSchema, {
  identifier: (invitation) => [invitation.invitation_id],
})

export const InvitationRenewed = defineEvent(
  'iam.invitation_renewed',
  invitationEventSchema,
)

// turystack:if invite_link
export const InvitationVerified = defineEvent(
  'iam.invitation_verified',
  invitationEventSchema,
)

// turystack:end
export const InvitationRevoked = defineEvent('iam.invitation_revoked', invitationEventSchema, {
  identifier: (invitation) => [invitation.invitation_id, 'revoked'],
})

export const InvitationClaimed = defineEvent('iam.invitation_claimed', invitationEventSchema, {
  identifier: (invitation) => [invitation.invitation_id, 'claimed'],
})
