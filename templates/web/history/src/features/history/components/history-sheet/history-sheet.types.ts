import type { AuditEvent } from '@/~sdk/types/audit-event'

export type HistorySheetProps = {
  entry: AuditEvent['audit_event_id'] | undefined
  onClose: () => void
}
