import type { PrefixedId } from '@turystack/fields/id'

import type { AuditEventReader } from '@/database.readers.js'

export type GetAuditEventInput = {
  audit_event_id: PrefixedId<'aud'>
}

export type GetAuditEventOptions = {
  reader: AuditEventReader
}
