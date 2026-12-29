import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import {
  Avatar,
  Badge,
  DateText,
  Identity,
  Table,
  type TableColumns,
  Typography,
} from '@turystack/react-ui'

import {
  ApplicationReadFailure,
  changedSearch,
  initialsOf,
  type ListPagination,
  type ListSearch,
  pagerOf,
  pageSizesOf,
  tableSortOf,
  // turystack:if !localized_content
  useRoleText,
  // turystack:end
  useRowActionsColumn,
} from '__SCOPE__/web-ui'
import { useListMembers } from '@/~sdk/membership/list-members'
import { useGetProfile } from '@/~sdk/profile/get-profile'
import type { Member } from '@/~sdk/types/member'
import { MembershipActions } from '@/features/members/components/membership-actions/membership-actions'
import { MembershipStatus } from '@/features/members/components/membership-status/membership-status'
import type { MembershipTableProps } from '@/features/members/components/membership-table/membership-table.types'
import { memberListQuery } from '@/features/members/support/members/members.query'

export function MembershipTable({
  onSearchChange,
  search,
}: MembershipTableProps) {
  const t = useTranslations('iam.members')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end
  const { invitation, member, tab, ...list } = search
  const query = useListMembers(list)
  const outcome = useDataOutcome({
    query,
    select: (page) => page.data,
  })
  const signedInUserId = useGetProfile().data?.user.user_id

  function handleView(next: Member) {
    onSearchChange({
      ...search,
      member: next.membership_id,
    })
  }

  function handleListChange(next: ListSearch) {
    onSearchChange({
      ...next,
      invitation,
      member,
      tab,
    })
  }

  function handlePage(pagination: ListPagination) {
    handleListChange(
      changedSearch(memberListQuery, list, {
        pagination,
      }),
    )
  }

  const sorting = tableSortOf(memberListQuery, list, handleListChange)

  const actionsColumn = useRowActionsColumn<Member>((row) => (
    <MembershipActions member={row} onView={handleView} />
  ))

  const columns: TableColumns<Member> = [
    {
      key: 'person',
      label: t('person'),
      selector: (row) => (
        <Identity
          action={
            row.user.user_id === signedInUserId ? (
              <Badge size="sm" variant="secondary">
                {t('you')}
              </Badge>
            ) : undefined
          }
          description={row.user.__PRIMARY_CONTACT__}
          media={
            <Avatar alt="" size="sm">
              {initialsOf(row.user.name)}
            </Avatar>
          }
          size="sm"
          title={row.user.name}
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
      label: t('statusLabel'),
      selector: (row) => <MembershipStatus status={row.status} />,
      sorter: true,
      width: 110,
    },
    {
      key: 'created_at',
      label: t('added'),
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
      activeKey={member}
      columns={columns}
      density="compact"
      errorSection={
        outcome.status === 'error' ? (
          <ApplicationReadFailure
            error={outcome.error}
            onRetry={outcome.retry}
          />
        ) : undefined
      }
      itemKey="membership_id"
      layoutWidth={872}
      onRowClick={handleView}
      onSortChange={sorting.onSortChange}
      outcome={outcome}
      pagination={
        query.data
          ? pagerOf(query.data.meta, handlePage, pageSizesOf(memberListQuery))
          : undefined
      }
      sort={sorting.sort}
    />
  )
}
