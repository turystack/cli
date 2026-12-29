// turystack:file-if audit
import type { HistoryAction } from '@/features/history/support/history/history.types.js'

export type HistoryActionFilterChipProps = {
  /** The actions offered: the ones this application's history can hold. */
  actions: readonly HistoryAction[]
  onSelectionChange: (selection: string | undefined) => void
  /** The `action` of the address, as `ListSchema` writes it. */
  selection: string | undefined
}
