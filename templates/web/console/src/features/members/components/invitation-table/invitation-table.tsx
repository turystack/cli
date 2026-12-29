import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { MailIcon } from '@turystack/react-icons'
import {
  Avatar,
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
// turystack:if invite_to_email && invite_to_phone
  contactOfInvitation,
// turystack:end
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
import { useListInvitations } from '@/~sdk/invitation/list-invitations'
import type { Invitation } from '@/~sdk/types/invitation'
import { InvitationActions } from '@/features/members/components/invitation-actions/invitation-actions'
import { InvitationStatus } from '@/features/members/components/invitation-status/invitation-status'
import type { InvitationTableProps } from '@/features/members/components/invitation-table/invitation-table.types'
import { InviteAction } from '@/features/members/components/invite-action/invite-action'
import { invitationListQuery } from '@/features/members/support/invitations/invitations.query'
import { PENDING_INVITATIONS } from '@/features/members/support/members/members.constants'

export function InvitationTable({
  onInvite,
  onSearchChange,
  search,
}: InvitationTableProps) {
  const t = useTranslations('iam.invitations')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end
  const { invitation, member, tab, ...list } = search
  const query = useListInvitations({
    ...list,
    status: PENDING_INVITATIONS,
  })
  const outcome = useDataOutcome({
    query,
    select: (page) => page.data,
  })

  function handleView(next: Invitation) {
    onSearchChange({
      ...search,
      invitation: next.invitation_id,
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
      changedSearch(invitationListQuery, list, {
        pagination,
      }),
    )
  }

  const sorting = tableSortOf(invitationListQuery, list, handleListChange)

  const actionsColumn = useRowActionsColumn<Invitation>((row) => (
    <InvitationActions invitation={row} onView={handleView} />
  ))

  const columns: TableColumns<Invitation> = [
    {
// turystack:if invite_to_email && invite_to_phone
      key: 'email',
      label: t('contact'),
// turystack:else
      key: '__INVITED_CONTACT__',
      label: t('__INVITED_CONTACT__'),
// turystack:end
      selector: (row) => (
        <Identity
          media={
            <Avatar alt="" size="sm">
              <MailIcon size={14} />
            </Avatar>
          }
          size="sm"
          title={__ROW_CONTACT__}
          variant="table"
        />
      ),
      sorter: true,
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
      selector: (row) => <InvitationStatus status={row.status} />,
      sorter: true,
      width: 110,
    },
    {
      key: 'expires_at',
      label: t('expires'),
      selector: (row) => (
        <Typography size="sm" variant="muted">
          <DateText
            inheritColor
            size="inherit"
            value={row.expires_at}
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
      activeKey={invitation}
      columns={columns}
      density="compact"
      emptySection={
        <EmptyState
          action={<InviteAction onInvite={onInvite} />}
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
      itemKey="invitation_id"
      layoutWidth={880}
      onRowClick={handleView}
      onSortChange={sorting.onSortChange}
      outcome={outcome}
      pagination={
        query.data
          ? pagerOf(
              query.data.meta,
              handlePage,
              pageSizesOf(invitationListQuery),
            )
          : undefined
      }
      sort={sorting.sort}
    />
  )
}
