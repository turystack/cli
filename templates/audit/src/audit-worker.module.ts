import { Module } from '@nestjs/common'

import { AuditTrailModule } from '@turystack/nestjs-audit'

import {
  AUDIT_EVENT_CATALOG,
} from '@/entities/audit-event/index.js'
import { RecordAuditEventUseCase } from '@/use-cases/audit-event/record-audit-event/index.js'

/** The trail's writer: the catalogue read into rows of the project's `audit_event`. */
@Module({
  exports: [
    RecordAuditEventUseCase,
  ],
  imports: [
    AuditTrailModule.register({
      catalogue: AUDIT_EVENT_CATALOG,
    }),
  ],
  providers: [
    RecordAuditEventUseCase,
  ],
})
export class AuditWorkerModule {}
