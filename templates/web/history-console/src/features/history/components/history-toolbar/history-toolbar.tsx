import { useTranslations } from 'use-intl'

import {
  ApplicationListToolbar,
  ORGANIZATION_HISTORY_ACTIONS,
  HistoryActionFilterChip,
  type HistorySearchControl,
  HistoryPeriodFilterChip,
  type HistorySearch,
} from '__SCOPE__/web-ui'


export function HistoryToolbar({
  onSearchChange,
  search,
}: HistorySearchControl) {
  const t = useTranslations('audit')

  function change(next: HistorySearch) {
    onSearchChange({
      ...search,
      ...next,
      page: undefined,
    })
  }

  function handleTerm(term: string | undefined) {
    change({
      search: term,
    })
  }

  function handleActions(action: string | undefined) {
    change({
      action,
    })
  }

  function handlePeriod(period: string | undefined) {
    change({
      occurred_at: period,
    })
  }

  function handleClear() {
    change({
      action: undefined,
      occurred_at: undefined,
    })
  }

  return (
    <ApplicationListToolbar
      onClear={handleClear}
      onTermChange={handleTerm}
      searchLabel={t('search')}
      searchPlaceholder={t('searchPlaceholder')}
      term={search.search}
    >
      <HistoryActionFilterChip
        actions={ORGANIZATION_HISTORY_ACTIONS}
        onSelectionChange={handleActions}
        selection={search.action}
      />
      <HistoryPeriodFilterChip
        onSelectionChange={handlePeriod}
        selection={search.occurred_at}
      />
    </ApplicationListToolbar>
  )
}
