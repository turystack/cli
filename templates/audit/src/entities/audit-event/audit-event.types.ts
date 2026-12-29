import type { z } from 'zod'

import type { PrefixedId } from '@turystack/fields/id'
import type {
  DateRange,
// turystack:if company
  Ids,
// turystack:end
  List,
  Pagination,
  Search,
  Sort,
} from '@turystack/query-dsl'

import type {
  auditEventActionSchema,
  auditEventSchema,
} from '@/entities/audit-event/audit-event.schema.js'

export type AuditEventRow = z.infer<typeof auditEventSchema>

export type AuditEventAction = z.infer<typeof auditEventActionSchema>

export type AuditEventListQuery = {
  action?: List<AuditEventAction>
  occurred_at?: DateRange
// turystack:if company
  organization_id?: Ids<'org'>
// turystack:end
  pagination: Pagination
  search?: Search<'name'>
  sort: Sort<'occurred_at'>
  tz?: string
}

type AuditEventPerson = {
  name: string
  user_id: PrefixedId<'usr'>
}

// turystack:if company
type AuditEventOrganization = {
  name: string
  organization_id: PrefixedId<'org'>
}

// turystack:end
export type AuditEventReadRow = AuditEventRow & {
  actor_user: AuditEventPerson | null
// turystack:if company
  organization: AuditEventOrganization | null
// turystack:end
}

export type AuditEventView = Pick<
  AuditEventRow,
  | 'action'
  | 'actor_kind'
  | 'audit_event_id'
  | 'changes'
  | 'client'
  | 'correlation_code'
  | 'ip_address'
  | 'occurred_at'
  | 'subject'
  | 'user_agent'
> & {
  actor: AuditEventPerson | null
// turystack:if company
  organization: AuditEventOrganization | null
// turystack:end
}
