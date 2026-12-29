import type { z } from 'zod'

import { defineRoute } from '@turystack/nestjs-server/contract'
import {
  DateRangeSchema,
// turystack:if company
  IdsSchema,
// turystack:end
  ListSchema,
  PaginatedResponseSchema,
  PaginationSchema,
  QuerySchema,
  SearchSchema,
  SortSchema,
  TimezoneSchema,
} from '@turystack/query-dsl'

import {
  AUDIT_EVENT_ACTIONS,
  auditEventSchema,
  auditExceptions,
} from '__SCOPE__/audit'
// turystack:if company
import { organizationSchema, userSchema } from '__SCOPE__/iam'
// turystack:else
import { userSchema } from '__SCOPE__/iam'
// turystack:end

export const auditEventItem = auditEventSchema
  .pick({
    action: true,
    actor_kind: true,
    audit_event_id: true,
    changes: true,
    client: true,
    correlation_code: true,
    ip_address: true,
    occurred_at: true,
    subject: true,
    user_agent: true,
  })
  .extend({
    actor: userSchema
      .pick({
        name: true,
        user_id: true,
      })
      .nullable()
      .meta({
        description: 'Who acted, by their current name; null when no person did',
      }),
// turystack:if company
    organization: organizationSchema
      .pick({
        name: true,
        organization_id: true,
      })
      .nullable()
      .meta({
        description: 'Organization whose data changed; null for an own account',
      }),
// turystack:end
  })
  .meta({
    id: 'AuditEvent',
  })

export const auditEventListQuery = QuerySchema({
  action: ListSchema(AUDIT_EVENT_ACTIONS),
  occurred_at: DateRangeSchema,
// turystack:if company
  organization_id: IdsSchema({
    prefix: 'org',
  }),
// turystack:end
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  search: SearchSchema({
    fields: [
      'name',
    ],
  }),
  sort: SortSchema(
    [
      'occurred_at',
    ],
    {
      default: [
        {
          direction: 'desc',
          field: 'occurred_at',
        },
      ],
    },
  ),
  tz: TimezoneSchema,
})

export const auditEventListResponse = PaginatedResponseSchema(auditEventItem)

export const auditEventPathParameters = auditEventSchema.pick({
  audit_event_id: true,
})

const roleUpdated: z.input<typeof auditEventItem> = {
  action: 'role_updated',
  actor: {
    name: 'Ana Ribeiro',
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  },
  actor_kind: 'operator',
  audit_event_id: 'aud_00UWauBjR4QwttuXXK4Z19qT',
  changes: {
    name: {
      after: 'Customer care',
      before: 'Support',
    },
  },
  client: 'backoffice',
  correlation_code: '6f1c2a9e-4b7d-4e0a-9c3f-2d8e5b1a7c40',
  ip_address: '189.40.12.77',
  occurred_at: new Date('2026-09-07T09:41:33.000Z'),
// turystack:if company
  organization: {
    name: 'Acme',
    organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
  },
// turystack:end
  subject: {
    key: 'support',
    name: 'Customer care',
    role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
  },
  user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
}

const roleDeleted: z.input<typeof auditEventItem> = {
  ...roleUpdated,
  action: 'role_deleted',
  audit_event_id: 'aud_00UWauBjR4QwttuXXK4Z19qS',
  changes: {},
  correlation_code: 'c4a8e2f0-6d1b-4c7e-8f3a-9b2d5e7c1a64',
  occurred_at: new Date('2026-09-06T17:20:10.000Z'),
  subject: {
    key: 'intern',
    name: 'Intern',
    role_id: 'rol_00UTbRnXx02ycDK28bqmNXUn',
  },
}

export const auditEventBackofficeRoutes = [
  defineRoute({
    audience: 'backoffice',
    description: 'What was done across the platform, newest first.',
    kind: 'list',
    method: 'GET',
    mocks: {
      default: {
        data: [
          roleUpdated,
          roleDeleted,
        ],
        meta: {
          limit: 20,
          mode: 'page',
          page: 1,
          total_items: 2,
          total_pages: 1,
        },
      },
      empty: {
        data: [],
        meta: {
          limit: 20,
          mode: 'page',
          page: 1,
          total_items: 0,
          total_pages: 0,
        },
      },
    },
    operationId: 'listAuditEvents',
    path: 'audit-events',
    query: auditEventListQuery,
    response: auditEventListResponse,
    summary: 'List Audit Events',
    tag: 'AuditEvent',
  }),
  defineRoute({
    audience: 'backoffice',
    description: 'One action of the history, with what it changed.',
    exceptions: [
      auditExceptions.auditEventNotFound,
    ],
    kind: 'read',
    method: 'GET',
    mocks: {
      default: roleUpdated,
      error: auditExceptions.auditEventNotFound,
    },
    operationId: 'getAuditEvent',
    path: 'audit-events/{audit_event_id}',
    pathParameters: auditEventPathParameters,
    response: auditEventItem,
    summary: 'Get Audit Event',
    tag: 'AuditEvent',
  }),
]

export type AuditEventItem = z.infer<typeof auditEventItem>
export type AuditEventListResponse = z.infer<typeof auditEventListResponse>
