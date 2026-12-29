import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import {
  Avatar,
  DateText,
  EmptyState,
  Identity,
  Table,
  type TableColumns,
  Typography,
} from '@turystack/react-ui'

import type {
  OrganizationRow,
  OrganizationTableProps,
} from './organization-table.types'
import {
  ApplicationReadFailure,
  changedSearch,
  initialsOf,
  type ListPagination,
  pagerOf,
  pageSizesOf,
  tableSortOf,
  useRowActionsColumn,
} from '__SCOPE__/web-ui'
import { useListOrganizations } from '@/~sdk/organization/list-organizations'
import { OrganizationActions } from '@/features/platform/components/organization-actions/organization-actions'
import {
  OrganizationKindBadge,
  OrganizationStatusBadge,
} from '@/features/platform/components/organization-badges/organization-badges'
import { organizationListQuery } from '@/features/platform/support/organizations/organizations.query'

export function OrganizationTable({
  onView,
  onSearchChange,
  search,
}: OrganizationTableProps) {
  const t = useTranslations('iam.organizations')
  const query = useListOrganizations(search)
  const outcome = useDataOutcome({
    query,
    select: (page) => page.data,
  })

  function handlePage(pagination: ListPagination) {
    onSearchChange(
      changedSearch(organizationListQuery, search, {
        pagination,
      }),
    )
  }

  const sorting = tableSortOf(organizationListQuery, search, onSearchChange)

  const actionsColumn = useRowActionsColumn<OrganizationRow>((row) => (
    <OrganizationActions onView={onView} organization={row} />
  ))

  const columns: TableColumns<OrganizationRow> = [
    {
      key: 'name',
      label: t('name'),
      selector: (row) => (
        <Identity
          description={row.slug}
          media={
            <Avatar alt="" size="sm" variant="square">
              {initialsOf(row.name)}
            </Avatar>
          }
          size="sm"
          title={row.name}
          variant="table"
        />
      ),
      sorter: true,
      width: 280,
    },
    {
      key: 'kind',
      label: t('kindLabel'),
      selector: (row) => <OrganizationKindBadge kind={row.kind} />,
      width: 120,
    },
    {
      key: 'status',
      label: t('status'),
      selector: (row) => <OrganizationStatusBadge status={row.status} />,
      sorter: true,
      width: 120,
    },
    // turystack:if workspaces
    {
      key: 'workspace_mode',
      label: t('modeLabel'),
      selector: (row) => t(`modes.${row.workspace_mode}`),
      width: 160,
    },
    // turystack:end
    {
      key: 'created_at',
      label: t('created'),
      selector: (row) => (
        <Typography size="sm" variant="muted">
          <DateText
            inheritColor
            size="inherit"
            value={row.created_at}
            variant="timestamp"
          />
        </Typography>
      ),
      sorter: true,
      width: 120,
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
      itemKey="organization_id"
      layoutWidth={800}
      onRowClick={onView}
      onSortChange={sorting.onSortChange}
      outcome={outcome}
      pagination={
        query.data
          ? pagerOf(
              query.data.meta,
              handlePage,
              pageSizesOf(organizationListQuery),
            )
          : undefined
      }
      sort={sorting.sort}
    />
  )
}
