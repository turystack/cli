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

export const SessionScopeChanged = defineEvent(
  'iam.session_scope_changed',
  sessionEventSchema,
)

export const SessionOrganizationChanged = defineEvent(
  'iam.session_organization_changed',
  sessionEventSchema,
)

// turystack:if workspaces
export const SessionWorkspaceChanged = defineEvent(
  'iam.session_workspace_changed',
  sessionEventSchema,
)
// turystack:end

export const SessionRevoked = defineEvent('iam.session_revoked', sessionEventSchema, {
  identifier: (session) => [session.session_id, 'revoked'],
})
