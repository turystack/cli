import { defineAuditCatalogue } from '@turystack/nestjs-audit'

import { iamAuditEventCatalog } from '@/entities/audit-event/audit-event-catalog/iam.catalog.js'

export const AUDIT_EVENT_CATALOG = defineAuditCatalogue([
  ...iamAuditEventCatalog,
])
