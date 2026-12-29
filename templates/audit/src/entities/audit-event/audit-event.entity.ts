import { Entity, EntityOf } from '@turystack/entity'
import type { AuditRow } from '@turystack/nestjs-audit'
import { omit, pick } from '@turystack/utils'

import { auditEventSchema } from '@/entities/audit-event/audit-event.schema.js'
import type {
  AuditEventReadRow,
  AuditEventRow,
  AuditEventView,
} from '@/entities/audit-event/audit-event.types.js'

@Entity('audit.audit_event')
export class AuditEvent extends EntityOf(auditEventSchema) {
  // The library types every id and value of its row as plain text.
  static fromTrail(
    row: AuditRow,
  ): Omit<AuditEventRow, 'audit_event_id' | 'created_at' | 'updated_at'> {
    return {
      ...omit(row, [
        'audit_event_id',
        'correlation_id',
        'is_test',
// turystack:if !company
        'organization_id',
// turystack:end
        'scope',
// turystack:if !workspaces
        'workspace_id',
// turystack:end
      ]),
      correlation_code: row.correlation_id,
    } as Omit<AuditEventRow, 'audit_event_id' | 'created_at' | 'updated_at'>
  }

  static describe(row: AuditEventReadRow): AuditEventView {
    return {
      ...pick(row, [
        'action',
        'actor_kind',
        'audit_event_id',
        'changes',
        'client',
        'correlation_code',
        'ip_address',
        'occurred_at',
        'subject',
        'user_agent',
      ]),
      actor: row.actor_user,
// turystack:if company
      organization: row.organization,
// turystack:end
    }
  }
}
