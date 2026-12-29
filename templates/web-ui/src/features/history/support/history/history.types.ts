// turystack:file-if audit

import type { ListSearch } from '@/support/list-search/list-search.js'

import type { HISTORY_ACTIONS } from '@/features/history/support/history/history.constants.js'

export type HistoryAction = (typeof HISTORY_ACTIONS)[number]

/** The address of the history: its list, and the action open over it. */
export type HistorySearch = ListSearch & {
  entry?: string
}

/** What the table and the toolbar of the history take from its route. */
export type HistorySearchControl = {
  onSearchChange: (search: HistorySearch) => void
  search: HistorySearch
}
