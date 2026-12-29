import { createFileRoute } from '@tanstack/react-router'

import {
  ApplicationList,
  ApplicationPage,
  HistoryPageHeader,
  type HistorySearch,
  readListSearch,
} from '__SCOPE__/web-ui'

import { HistorySheet } from '@/features/history/components/history-sheet/history-sheet'
import { HistoryTable } from '@/features/history/components/history-table/history-table'
import { HistoryToolbar } from '@/features/history/components/history-toolbar/history-toolbar'
import { historyListQuery } from '@/features/history/support/history/history.query'

export const Route = createFileRoute('/_app/history')({
  component: HistoryRoute,
  validateSearch: (raw: Record<string, unknown>): HistorySearch => ({
    ...readListSearch(historyListQuery, raw),
    entry: typeof raw.entry === 'string' ? raw.entry : undefined,
  }),
})

function HistoryRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  function handleSearchChange(next: HistorySearch) {
    void navigate({
      search: next,
    })
  }

  function handleClose() {
    handleSearchChange({
      ...search,
      entry: undefined,
    })
  }

  return (
    <ApplicationPage>
      <HistoryPageHeader />
      <ApplicationList
        toolbar={
          <HistoryToolbar
            onSearchChange={handleSearchChange}
            search={search}
          />
        }
      >
        <HistoryTable
          onSearchChange={handleSearchChange}
          search={search}
        />
      </ApplicationList>
      <HistorySheet
        entry={search.entry}
        onClose={handleClose}
      />
    </ApplicationPage>
  )
}
