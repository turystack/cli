import { useTranslations } from 'use-intl'

import {
  ApplicationListToolbar,
  HISTORY_ACTIONS,
  HistoryActionFilterChip,
  type HistorySearchControl,
  HistoryPeriodFilterChip,
  type HistorySearch,
} from '__SCOPE__/web-ui'

import { HistoryOrganizationFilterChip } from '@/features/history/components/history-organization-filter-chip/history-organization-filter-chip'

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

  function handleOrganization(organization: string | undefined) {
    change({
      organization_id: organization,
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
      organization_id: undefined,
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
        actions={HISTORY_ACTIONS}
        onSelectionChange={handleActions}
        selection={search.action}
      />
      <HistoryOrganizationFilterChip
        onSelectionChange={handleOrganization}
        selection={search.organization_id}
      />
      <HistoryPeriodFilterChip
        onSelectionChange={handlePeriod}
        selection={search.occurred_at}
      />
    </ApplicationListToolbar>
  )
}
