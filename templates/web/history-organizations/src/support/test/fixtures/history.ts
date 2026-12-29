import type { AuditEvent } from '@/~sdk/types/audit-event'

/** A page of the history, as the API answers one. */
export function historyPageOf(data: AuditEvent[]) {
  return {
    data,
    meta: {
      limit: 10,
      mode: 'page' as const,
      page: 1,
      total_items: data.length,
      total_pages: data.length === 0 ? 0 : 1,
    },
  }
}

export function makeAuditEvent(
  overrides: Partial<AuditEvent> = {},
): AuditEvent {
  return {
    action: 'role_updated',
    actor: {
      name: 'Ana Ribeiro',
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    },
    actor_kind: 'user',
    audit_event_id: 'aud_00UWauBjR4QwttuXXK4Z19qT',
    changes: {
      name: {
        after: 'Atendimento',
        before: 'Suporte',
      },
    },
    client: '__AUDIENCE__',
    correlation_code: '6f1c2a9e-4b7d-4e0a-9c3f-2d8e5b1a7c40',
    ip_address: '189.40.12.77',
    occurred_at: '2026-09-07T09:41:33.000Z',
    organization: {
      name: 'Acme',
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
    },
    subject: {
      key: 'support',
      name: 'Atendimento',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    },
    user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    ...overrides,
  }
}
