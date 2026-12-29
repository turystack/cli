import { z } from 'zod'

import { PrefixedIdSchema } from '@turystack/fields'

import {
  AUDIT_EVENT_ACTIONS,
  AUDIT_EVENT_ACTOR_KINDS,
} from '__SCOPE__/database'
import {
// turystack:if company
  organizationSchema,
// turystack:end
  sessionClientSchema,
  sessionSchema,
  userSchema,
// turystack:if workspaces
  workspaceSchema,
// turystack:end
} from '__SCOPE__/iam'

export const auditEventActionSchema = z.enum(AUDIT_EVENT_ACTIONS).meta({
  description: 'Catalogue action, <subject>_<past participle>',
  example: 'role_updated',
  id: 'AuditEventAction',
})

export const auditEventActorKindSchema = z.enum(AUDIT_EVENT_ACTOR_KINDS).meta({
  description: 'Who acted: a person, an operator, a job or a provider',
  example: 'user',
  id: 'AuditEventActorKind',
})

export const auditEventChangeSchema = z
  .object({
    before: z.unknown().meta({
      description: 'Value before the action',
      example: 'Support',
    }),
    after: z.unknown().meta({
      description: 'Value after the action',
      example: 'Customer care',
    }),
  })
  .meta({
    description: 'One declared field, before and after',
    id: 'AuditEventChange',
  })

export const auditEventSchema = z.object({
  audit_event_id: PrefixedIdSchema('aud').meta({
    description: 'Audit event id',
    example: 'aud_00UWauBjR4QwttuXXK4Z19qT',
  }),
// turystack:if company
  organization_id: organizationSchema.shape.organization_id.nullable().meta({
    description: 'Organization whose data changed; null for the own account',
    example: 'org_00UTbS6uO030GzsnP45TGzmy',
  }),
// turystack:end
// turystack:if workspaces
  workspace_id: workspaceSchema.shape.workspace_id.nullable().meta({
    description: 'Workspace of the action; null when not one workspace',
    example: null,
  }),
// turystack:end
  actor_user_id: userSchema.shape.user_id.nullable().meta({
    description: 'Who acted; null when no person did',
    example: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  }),
  session_id: sessionSchema.shape.session_id.nullable().meta({
    description: 'Session the person acted through; null when none carried it',
    example: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
  }),
  action: auditEventActionSchema,
  actor_kind: auditEventActorKindSchema,
  client: sessionClientSchema.nullable().meta({
    description: 'App the person acted in; null when no session',
    example: 'backoffice',
  }),
  subject: z.record(z.string(), z.unknown()).meta({
    description: 'What the action is about, with the names it had then',
    example: {
      key: 'support',
      name: 'Support',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    },
  }),
  changes: z.record(z.string(), auditEventChangeSchema).meta({
    description: 'Declared fields that changed; empty when none',
    example: {
      name: {
        after: 'Customer care',
        before: 'Support',
      },
    },
  }),
  ip_address: z.string().nullable().meta({
    description: 'Request origin; null when not a person or unknown',
    example: '189.40.12.77',
  }),
  user_agent: z.string().nullable().meta({
    description: 'Request agent; null like ip_address',
    example: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
  }),
  correlation_code: z.string().min(1).max(128).nullable().meta({
    description: 'Correlation id of the originating request',
    example: '6f1c2a9e-4b7d-4e0a-9c3f-2d8e5b1a7c40',
  }),
  fact_reference: z.string().meta({
    description: '<action>:<fact id>; one row per fact',
    example: 'role_updated:rol_00UTbRnXx02ycDK28bqmNXUm',
  }),
  occurred_at: z.date().meta({
    description: 'When the action took effect; the list orders by it',
    example: '2026-09-07T09:41:33.000Z',
  }),
  created_at: z.date().meta({
    description: 'When the trail recorded it',
    example: '2026-09-07T09:41:34.000Z',
  }),
  updated_at: z.date().meta({
    description: 'Equals created_at: the row never changes once written',
    example: '2026-09-07T09:41:34.000Z',
  }),
})
