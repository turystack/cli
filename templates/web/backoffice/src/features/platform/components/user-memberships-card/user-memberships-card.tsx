import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import {
  Card,
  DateText,
  EmptyState,
  Identity,
  Table,
  type TableColumns,
  Typography,
} from '@turystack/react-ui'

import type {
  UserMembershipRow,
  UserMembershipsCardProps,
} from './user-memberships-card.types'
import {
  ApplicationReadFailure,
  changedSearch,
  type ListPagination,
  type ListSearch,
  pagerOf,
  pageSizesOf,
  tableSortOf,
  // turystack:if !localized_content
  useRoleText,
  // turystack:end
  usePageOffer,
  useRowActionsColumn,
} from '__SCOPE__/web-ui'
import { useListUserMemberships } from '@/~sdk/user/list-user-memberships'
import { MembershipStatus } from '@/features/platform/components/membership-status/membership-status'
import { UserMembershipActions } from '@/features/platform/components/user-membership-actions/user-membership-actions'
import { userMembershipListQuery } from '@/features/platform/support/users/users.query'
import { PAGE_PERMISSIONS } from '@/support/page-permissions/page-permissions.constants'

export function UserMembershipsCard({
  onSearchChange,
  onView,
  search,
  userId,
}: UserMembershipsCardProps) {
  const t = useTranslations('iam.people')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end
  const offersPage = usePageOffer(PAGE_PERMISSIONS)
  const handleView = offersPage('/organizations/$organizationId')
    ? onView
    : undefined
  const { tab, ...list } = search
  const query = useListUserMemberships({
    ...list,
    user_id: userId,
  })
  const outcome = useDataOutcome({
    query,
    select: (page) => page.data,
  })

  function handleListChange(next: ListSearch) {
    onSearchChange({
      ...next,
      tab,
    })
  }

  function handlePage(pagination: ListPagination) {
    handleListChange(
      changedSearch(userMembershipListQuery, list, {
        pagination,
      }),
    )
  }

  const sorting = tableSortOf(userMembershipListQuery, list, handleListChange)

  const actionsColumn = useRowActionsColumn<UserMembershipRow>(
    (row) =>
      handleView && (
        <UserMembershipActions membership={row} onView={handleView} />
      ),
  )

  const columns: TableColumns<UserMembershipRow> = [
    {
      key: 'organization',
      label: t('organization'),
      selector: (row) => (
        <Identity
          description={row.organization.slug}
          size="sm"
          title={row.organization.name}
          variant="table"
        />
      ),
      width: 260,
    },
    {
      key: 'role',
      label: t('role'),
      // turystack:if localized_content
      selector: (row) => row.role.name,
      // turystack:else
      selector: (row) => nameOf(row.role),
      // turystack:end
      width: 150,
    },
    // turystack:if workspaces
    {
      key: 'scope',
      label: t('scope'),
      selector: (row) => row.workspace?.name ?? t('wholeOrganization'),
      width: 160,
    },
    // turystack:end
    {
      key: 'status',
      label: t('status'),
      selector: (row) => <MembershipStatus status={row.status} />,
      sorter: true,
      width: 110,
    },
    {
      key: 'created_at',
      label: t('since'),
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
    ...(handleView
      ? [
          actionsColumn,
        ]
      : []),
  ]

  return (
    <Card>
      <Card.Content>
        <Table
          columns={columns}
          density="compact"
          emptySection={
            <EmptyState
              description={t('noMembershipsDescription')}
              size="sm"
              title={t('noMemberships')}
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
          itemKey="membership_id"
          layoutWidth={800}
          onRowClick={handleView}
          onSortChange={sorting.onSortChange}
          outcome={outcome}
          pagination={
            query.data
              ? pagerOf(
                  query.data.meta,
                  handlePage,
                  pageSizesOf(userMembershipListQuery),
                )
              : undefined
          }
          sort={sorting.sort}
        />
      </Card.Content>
    </Card>
  )
}
