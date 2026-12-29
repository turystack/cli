import type { AuditTrailService } from '@turystack/nestjs-audit'
import type { ReaderOf } from '@turystack/nestjs-context'

export type RecordAuditEventInput = {
  event: Parameters<AuditTrailService['record']>[0]
}

export type RecordAuditEventOptions = {
  reader: ReaderOf<'system'>
}
