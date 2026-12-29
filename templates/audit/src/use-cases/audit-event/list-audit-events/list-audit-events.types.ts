import type { AuditEventReader } from '@/database.readers.js'
import type { AuditEventListQuery } from '@/entities/audit-event/index.js'

export type ListAuditEventsInput = {
  query: AuditEventListQuery
}

export type ListAuditEventsOptions = {
  reader: AuditEventReader
}
