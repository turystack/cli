// turystack:file-if audit
import type { BaseAuditEvent } from '@/register.js'

export function makeAuditEvent(
  overrides: Partial<BaseAuditEvent> = {},
): BaseAuditEvent {
  return {
    action: 'role_updated',
    actor: {
      name: 'Ana Ribeiro',
    },
    actor_kind: 'user',
    changes: {
      name: {
        after: 'Atendimento',
        before: 'Suporte',
      },
    },
    client: '__ROLE_APP__',
    ip_address: '189.40.12.77',
    occurred_at: '2026-09-07T09:41:33.000Z',
    subject: {
      key: 'support',
      name: 'Atendimento',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    },
    user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    ...overrides,
  }
}
