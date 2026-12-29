// turystack:file-if audit
import type { HISTORY_FIELDS } from '@/features/history/support/history/history.constants.js'

/** One field an action changed, in the reader's words. */
export type HistoryChange = {
  field: (typeof HISTORY_FIELDS)[number]
  label: string
  value: string
}
