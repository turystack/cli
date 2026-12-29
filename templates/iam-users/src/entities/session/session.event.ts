import { defineEvent, eventIdentifierSchema } from '@turystack/nestjs-events'

import { sessionEventDataSchema } from '@/entities/session/session.schema.js'

const sessionEventSchema = sessionEventDataSchema
  .extend({
    identifier: eventIdentifierSchema,
  })
  .strict()

export const SessionCreated = defineEvent('iam.session_created', sessionEventSchema, {
  identifier: (session) => [session.session_id],
})

export const SessionRotated = defineEvent(
  'iam.session_rotated',
  sessionEventSchema,
)

export const SessionRevoked = defineEvent('iam.session_revoked', sessionEventSchema, {
  identifier: (session) => [session.session_id, 'revoked'],
})
