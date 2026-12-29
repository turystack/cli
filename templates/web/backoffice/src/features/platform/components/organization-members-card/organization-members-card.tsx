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
  OrganizationMemberRow,
  OrganizationMembersCardProps,
} from './organization-members-card.types'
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
import { useGetOrganization } from '@/~sdk/organization/get-organization'
import { useListOrganizationMembers } from '@/~sdk/organization/list-organization-members'
import { MembershipStatus } from '@/features/platform/components/membership-status/membership-status'
import { OrganizationMemberActions } from '@/features/platform/components/organization-member-actions/organization-member-actions'
import { organizationMemberListQuery } from '@/features/platform/support/organizations/organizations.query'
import { USER_PAGE_OF } from '@/features/platform/support/platform/platform.constants'
import { PAGE_PERMISSIONS } from '@/support/page-permissions/page-permissions.constants'

export function OrganizationMembersCard({
  onSearchChange,
  onView,
  organizationId,
  search,
}: OrganizationMembersCardProps) {
  const t = useTranslations('iam.organizations')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end
  const offersPage = usePageOffer(PAGE_PERMISSIONS)
  const { tab, ...list } = search
  const query = useListOrganizationMembers({
    ...list,
    organization_id: organizationId,
  })
  const outcome = useDataOutcome({
    query,
    select: (page) => page.data,
  })
  const organization = useGetOrganization({
    organization_id: organizationId,
  })
  const kind = organization.data?.kind === 'platform' ? 'platform' : 'customer'
  const handleView = offersPage(USER_PAGE_OF[kind])
    ? (member: OrganizationMemberRow) => onView(member, kind)
    : undefined

  function handleListChange(next: ListSearch) {
    onSearchChange({
      ...next,
      tab,
    })
  }

  function handlePage(pagination: ListPagination) {
    handleListChange(
      changedSearch(organizationMemberListQuery, list, {
        pagination,
      }),
    )
  }

  const sorting = tableSortOf(
    organizationMemberListQuery,
    list,
    handleListChange,
  )

  const actionsColumn = useRowActionsColumn<OrganizationMemberRow>(
    (row) =>
      handleView && (
        <OrganizationMemberActions member={row} onView={handleView} />
      ),
  )

  const columns: TableColumns<OrganizationMemberRow> = [
    {
      key: 'person',
      label: t('person'),
      selector: (row) => (
        <Identity
          description={row.user.__PRIMARY_CONTACT__}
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
      label: t('status'),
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
      width: 130,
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
              description={t('noMembersDescription')}
              size="sm"
              title={t('noMembers')}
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
                  pageSizesOf(organizationMemberListQuery),
                )
              : undefined
          }
          sort={sorting.sort}
        />
      </Card.Content>
    </Card>
  )
}
