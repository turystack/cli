export { AUDIT_TRAIL_HANDLER_OPTIONS } from '@turystack/nestjs-audit'

export { AUDIT_EVENT_ACTIONS } from '__SCOPE__/database'

export type { AuditExceptionCode } from '@/support/audit.exceptions.js'
export { auditExceptions } from '@/support/audit.exceptions.js'
export { auditProviders } from '@/support/audit.providers.js'

export { AuditModule } from '@/audit.module.js'
export { AuditWorkerModule } from '@/audit-worker.module.js'
export type { AuditEventReader } from '@/database.readers.js'
export { auditEventReaders } from '@/database.readers.js'
export { auditTables } from '@/database.tables.js'
export type {
  AuditEventAction,
  AuditEventListQuery,
  AuditEventRow,
  AuditEventView,
} from '@/entities/audit-event/index.js'
export {
  AUDIT_EVENT_CATALOG,
  AuditEvent,
  auditEventActionSchema,
  auditEventActorKindSchema,
  auditEventChangeSchema,
  auditEventSchema,
} from '@/entities/audit-event/index.js'
export type {
  GetAuditEventInput,
  GetAuditEventOptions,
} from '@/use-cases/audit-event/get-audit-event/index.js'
export { GetAuditEventUseCase } from '@/use-cases/audit-event/get-audit-event/index.js'
export type {
  ListAuditEventsInput,
  ListAuditEventsOptions,
} from '@/use-cases/audit-event/list-audit-events/index.js'
export { ListAuditEventsUseCase } from '@/use-cases/audit-event/list-audit-events/index.js'
export type {
  RecordAuditEventInput,
  RecordAuditEventOptions,
} from '@/use-cases/audit-event/record-audit-event/index.js'
export { RecordAuditEventUseCase } from '@/use-cases/audit-event/record-audit-event/index.js'
