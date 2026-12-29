import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { EyeIcon } from '@turystack/react-icons'
import {
  ActionMenu,
  DateText,
  EmptyState,
  Identity,
  Table,
  type TableColumns,
  Typography,
} from '@turystack/react-ui'

import {
  ApplicationReadFailure,
  changedSearch,
  type HistorySearchControl,
  type ListPagination,
  type ListSearch,
  pagerOf,
  pageSizesOf,
  tableSortOf,
  useHistoryText,
  useRowActionsColumn,
} from '__SCOPE__/web-ui'

import { useListAuditEvents } from '@/~sdk/audit-event/list-audit-events'
import type { AuditEvent } from '@/~sdk/types/audit-event'
import { historyListQuery } from '@/features/history/support/history/history.query'

export function HistoryTable({ onSearchChange, search }: HistorySearchControl) {
  const t = useTranslations('audit')
  const tApp = useTranslations('app.actions')
  const { actionOf, actorOf, clientOf, targetOf } = useHistoryText()
  const { entry, ...list } = search
  const query = useListAuditEvents(list)
  const outcome = useDataOutcome({
    query,
    select: (page) => page.data,
  })

  function handleView(event: AuditEvent) {
    onSearchChange({
      ...search,
      entry: event.audit_event_id,
    })
  }

  function handleListChange(next: ListSearch) {
    onSearchChange({
      ...next,
      entry,
    })
  }

  function handlePage(pagination: ListPagination) {
    handleListChange(
      changedSearch(historyListQuery, list, {
        pagination,
      }),
    )
  }

  const actionsColumn = useRowActionsColumn<AuditEvent>((row) => (
    <ActionMenu
      actions={[
        {
          id: 'view',
          label: tApp('viewDetails'),
          leftSection: <EyeIcon size={16} />,
          onSelect: () => handleView(row),
        },
      ]}
      ariaLabel={tApp('optionsOf', {
        name: actionOf(row),
      })}
    />
  ))

  const sorting = tableSortOf(historyListQuery, list, handleListChange)

  const columns: TableColumns<AuditEvent> = [
    {
      key: 'action',
      label: t('actionColumn'),
      selector: (row) => (
        <Identity
          description={targetOf(row)}
          size="sm"
          title={actionOf(row)}
          variant="table"
        />
      ),
      width: 280,
    },
    {
      key: 'actor',
      label: t('actorColumn'),
      selector: (row) => (
        <Identity
          description={clientOf(row) ?? undefined}
          size="sm"
          title={actorOf(row)}
          variant="table"
        />
      ),
      width: 200,
    },
    {
      key: 'organization',
      label: t('organization'),
      selector: (row) => (
        <Typography
          size="sm"
          variant="muted"
        >
          {row.organization?.name ?? '—'}
        </Typography>
      ),
      width: 180,
    },
    {
      key: 'occurred_at',
      label: t('when'),
      selector: (row) => (
        <Typography
          size="sm"
          variant="muted"
        >
          <DateText
            inheritColor
            size="inherit"
            value={row.occurred_at}
            variant="timestamp"
          />
        </Typography>
      ),
      sorter: true,
      width: 140,
    },
    actionsColumn,
  ]

  return (
    <Table
      columns={columns}
      density="compact"
      emptySection={
        <EmptyState
          description={t('emptyDescription')}
          headingLevel={2}
          size="sm"
          title={t('empty')}
        />
      }
      errorSection={
        outcome.status === 'error' ? (
          <ApplicationReadFailure
            error={outcome.error}
            onRetry={outcome.retry}
          />
        ) : undefined
      }
      itemKey="audit_event_id"
      layoutWidth={872}
      onRowClick={handleView}
      onSortChange={sorting.onSortChange}
      outcome={outcome}
      pagination={
        query.data
          ? pagerOf(
              query.data.meta,
              handlePage,
              pageSizesOf(historyListQuery),
            )
          : undefined
      }
      sort={sorting.sort}
    />
  )
}
