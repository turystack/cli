import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import {
// turystack:if email
  Badge,
// turystack:end
  DateText,
  EmptyState,
  Identity,
  Table,
  type TableColumns,
  Typography,
} from '@turystack/react-ui'

import type { UserRow, UserTableProps } from './user-table.types'
import {
  ApplicationReadFailure,
  changedSearch,
  type ListPagination,
  pagerOf,
  pageSizesOf,
  tableSortOf,
  // turystack:if !localized_content
  useRoleText,
  // turystack:end
  useRowActionsColumn,
} from '__SCOPE__/web-ui'
import { useListUsers } from '@/~sdk/user/list-users'
import { UserActions } from '@/features/users/components/user-actions/user-actions'
import { userListQuery } from '@/features/users/support/users/users.query'

export function UserTable({
  onSearchChange,
  onView,
  search,
}: UserTableProps) {
  const t = useTranslations('iam.people')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end
  const query = useListUsers(search)
  const outcome = useDataOutcome({
    query,
    select: (page) => page.data,
  })

  function handlePage(pagination: ListPagination) {
    onSearchChange(
      changedSearch(userListQuery, search, {
        pagination,
      }),
    )
  }

  const sorting = tableSortOf(userListQuery, search, onSearchChange)

  const actionsColumn = useRowActionsColumn<UserRow>((row) => (
    <UserActions onView={onView} user={row} />
  ))

  const columns: TableColumns<UserRow> = [
    {
      key: 'name',
      label: t('person'),
      selector: (row) => (
        <Identity
          description={row.__PRIMARY_CONTACT__}
          size="sm"
          title={row.name}
          variant="table"
        />
      ),
      sorter: true,
      sticky: 'left',
      width: 260,
    },
    {
      key: 'roles',
      label: t('roles'),
      selector: (row) => (
        <Typography size="sm">
          {/* turystack:if localized_content */}
          {row.roles.map((role) => role.name).join(', ')}
          {/* turystack:else */}
          {row.roles.map((role) => nameOf(role)).join(', ')}
          {/* turystack:end */}
        </Typography>
      ),
      width: 200,
    },
    // turystack:if email
    {
      key: 'verified',
      label: t('email'),
      selector: (row) => (
        <Badge size="sm" variant={row.email_verified ? 'success' : 'warning'}>
          {row.email_verified ? t('verified') : t('unverified')}
        </Badge>
      ),
      width: 130,
    },
    // turystack:end
    {
      key: 'last_signed_in_at',
      label: t('lastSignIn'),
      selector: (row) =>
        row.last_signed_in_at ? (
          <Typography size="sm" variant="muted">
            <DateText
              inheritColor
              size="inherit"
              value={row.last_signed_in_at}
              variant="timestamp"
            />
          </Typography>
        ) : (
          t('never')
        ),
      sorter: true,
      width: 160,
    },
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
      itemKey="user_id"
      layoutWidth={920}
      onRowClick={onView}
      onSortChange={sorting.onSortChange}
      outcome={outcome}
      pagination={
        query.data
          ? pagerOf(query.data.meta, handlePage, pageSizesOf(userListQuery))
          : undefined
      }
      sort={sorting.sort}
    />
  )
}
