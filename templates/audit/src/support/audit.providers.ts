import { GetAuditEventUseCase } from '@/use-cases/audit-event/get-audit-event/index.js'
import { ListAuditEventsUseCase } from '@/use-cases/audit-event/list-audit-events/index.js'

export const auditProviders = [
  GetAuditEventUseCase,
  ListAuditEventsUseCase,
]
