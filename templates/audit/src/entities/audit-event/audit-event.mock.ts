import {
  type AuditAction,
  AuditTrailService,
  defineAuditCatalogue,
} from '@turystack/nestjs-audit'
import type { EnvelopeActor, EventContract } from '@turystack/nestjs-events'
import { omit } from '@turystack/utils'

import { AuditEvent } from '@/entities/audit-event/audit-event.entity.js'
import type { AuditEventRow } from '@/entities/audit-event/audit-event.types.js'

export function mockAuditEvent(
  overrides: Partial<AuditEventRow> = {},
): AuditEvent {
  return new AuditEvent({
    action: 'role_updated',
    actor_kind: 'user',
    actor_user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    audit_event_id: 'aud_00UWauBjR4QwttuXXK4Z19qT',
    changes: {
      name: {
        after: 'Customer care',
        before: 'Support',
      },
    },
    client: 'backoffice',
    correlation_code: '6f1c2a9e-4b7d-4e0a-9c3f-2d8e5b1a7c40',
    created_at: new Date('2026-09-07T09:41:34.000Z'),
    fact_reference: 'role_updated:rol_00UTbRnXx02ycDK28bqmNXUm',
    ip_address: '189.40.12.77',
    occurred_at: new Date('2026-09-07T09:41:33.000Z'),
// turystack:if company
    organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
// turystack:end
    session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
    subject: {
      key: 'support',
      name: 'Customer care',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    },
    updated_at: new Date('2026-09-07T09:41:34.000Z'),
    user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
// turystack:if workspaces
    workspace_id: null,
// turystack:end
    ...overrides,
  })
}

export function mockAuditFact() {
  return {
    correlation_id: '6f1c2a9e-4b7d-4e0a-9c3f-2d8e5b1a7c40',
    person: {
      actor_kind: 'user',
      actor_user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
      client: 'backoffice',
      ip_address: '189.40.12.77',
      session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
      user_agent: 'Mozilla/5.0',
    } as const satisfies EnvelopeActor,
    published_at: new Date('2026-09-07T10:00:00.000Z'),
  }
}

// What a fact carries of a whole record: the project's answers decide its fields.
export function mockFactOf(
  contract: EventContract,
  data: Record<string, unknown>,
): Record<string, unknown> {
  const { error } = contract.schema.safeParse(data)
  const uncarried = error?.issues.flatMap((issue) =>
    issue.code === 'unrecognized_keys' ? issue.keys : [],
  )

  return omit(data, uncarried ?? [])
}

// The rows the trail writes for one delivered fact, with no database: the library's own build.
export function auditRowsOf(
  catalog: readonly AuditAction[],
  contract: EventContract,
  data: Record<string, unknown>,
  actor?: EnvelopeActor,
) {
  const fact = mockAuditFact()
  const trail = new AuditTrailService(defineAuditCatalogue(catalog))

  return trail
    .rowsOf({
      ...(actor !== undefined && {
        actor,
      }),
      correlation_id: fact.correlation_id,
      data: mockFactOf(contract, data),
      name: contract.name,
      published_at: fact.published_at.toISOString(),
    })
    .rows.map((item) =>
      omit(item, [
        'audit_event_id',
        'is_test',
      ]),
    )
}
