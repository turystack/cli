import {
  defineDatabaseTables,
  type InferDatabaseTables,
} from '@turystack/nestjs-database'

import { databaseSchema } from '__SCOPE__/database'

import { auditEventReaders } from '@/database.readers.js'
import { AuditEvent } from '@/entities/audit-event/audit-event.entity.js'

export const auditTables = defineDatabaseTables(databaseSchema, {
  audit_event: {
    entity: AuditEvent,
    readers: auditEventReaders,
  },
})

declare module '@turystack/nestjs-database' {
  interface DatabaseTableRegistry
    extends InferDatabaseTables<typeof auditTables> {}
}
