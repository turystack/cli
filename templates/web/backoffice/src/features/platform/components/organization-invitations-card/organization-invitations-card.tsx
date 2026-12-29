// turystack:file-if company_invite_only
import { useTranslations } from 'use-intl'

import {
  type DataQuery,
  useDataOutcome,
  useDisclosure,
} from '@turystack/react-hooks'
import { MailIcon, UserPlusIcon } from '@turystack/react-icons'
import {
  Avatar,
  Button,
  Card,
  DateText,
  EmptyState,
  Flex,
  Identity,
  Table,
  type TableColumns,
  Typography,
} from '@turystack/react-ui'

import type {
  InviteFirstOwnerActionProps,
  OrganizationInvitationsCardProps,
} from './organization-invitations-card.types'
import {
  ApplicationReadFailure,
  changedSearch,
// turystack:if invite_to_email && invite_to_phone
  contactOfInvitation,
// turystack:end
  InvitationStatus,
  type ListPagination,
  type ListSearch,
  pagerOf,
  pageSizesOf,
  tableSortOf,
  usePermissionReason,
  // turystack:if !localized_content
  useRoleText,
  // turystack:end
  useRowActionsColumn,
} from '__SCOPE__/web-ui'
import { useGetOrganization } from '@/~sdk/organization/get-organization'
import {
  type ListOrganizationInvitationsData,
  useListOrganizationInvitations,
} from '@/~sdk/organization/list-organization-invitations'
import {
  type ListOrganizationMembersData,
  useListOrganizationMembers,
} from '@/~sdk/organization/list-organization-members'
import { OrganizationOwnerSheet } from '@/features/platform/components/organization-owner-sheet/organization-owner-sheet'
import { OrganizationInvitationActions } from '@/features/platform/components/organization-invitation-actions/organization-invitation-actions'
import type { OrganizationInvitationRow } from '@/features/platform/components/organization-invitation-actions/organization-invitation-actions.types'
import { OrganizationInvitationSheet } from '@/features/platform/components/organization-invitation-sheet/organization-invitation-sheet'
import { organizationInvitationListQuery } from '@/features/platform/support/organizations/organizations.query'
import { PENDING_INVITATIONS } from '@/features/platform/support/platform/platform.constants'

/** Nobody belongs to the organization, and no invitation waits for an answer. */
function useAwaitsOwner(organizationId: string): boolean {
  const members: DataQuery<ListOrganizationMembersData> =
    useListOrganizationMembers({
      limit: 1,
      organization_id: organizationId,
    })
  const pending: DataQuery<ListOrganizationInvitationsData> =
    useListOrganizationInvitations({
      limit: 1,
      organization_id: organizationId,
      status: PENDING_INVITATIONS,
    })

  return members.data?.data.length === 0 && pending.data?.data.length === 0
}

function InviteFirstOwnerAction({ organization }: InviteFirstOwnerActionProps) {
  const t = useTranslations('iam.organizations')
  const inviting = useDisclosure()
  const invite = usePermissionReason([
    'backoffice:organization_invitation.create',
  ])

  return (
    <>
      <Button
        disabledReason={invite.reason}
        leftSection={<UserPlusIcon size={16} />}
        loading={invite.loading}
        onClick={inviting.on}
        size="sm"
      >
        {t('inviteFirstOwner')}
      </Button>
      <OrganizationOwnerSheet
        onClose={inviting.off}
        open={inviting.value}
        organization={organization}
      />
    </>
  )
}

export function OrganizationInvitationsCard({
  onSearchChange,
  organizationId,
  search,
}: OrganizationInvitationsCardProps) {
  const t = useTranslations('iam.organizations')
  const tInvitation = useTranslations('iam.invitations')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end
  const { invitation, tab, ...list } = search
  const query = useListOrganizationInvitations({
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
  const awaitsOwner = useAwaitsOwner(organizationId)

  function handleView(next: OrganizationInvitationRow) {
    onSearchChange({
      ...search,
      invitation: next.invitation_id,
    })
  }

  function handleDismiss() {
    onSearchChange({
      ...search,
      invitation: undefined,
    })
  }

  function handleListChange(next: ListSearch) {
    onSearchChange({
      ...next,
      tab,
    })
  }

  function handlePage(pagination: ListPagination) {
    handleListChange(
      changedSearch(organizationInvitationListQuery, list, {
        pagination,
      }),
    )
  }

  const sorting = tableSortOf(
    organizationInvitationListQuery,
    list,
    handleListChange,
  )

  const actionsColumn = useRowActionsColumn<OrganizationInvitationRow>(
    (row) => (
      <OrganizationInvitationActions
        invitation={row}
        onView={handleView}
        organizationId={organizationId}
      />
    ),
  )

  const columns: TableColumns<OrganizationInvitationRow> = [
    {
      key: 'contact',
// turystack:if invite_to_email && invite_to_phone
      label: tInvitation('contact'),
// turystack:else
      label: tInvitation('__INVITED_CONTACT__'),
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
      width: 260,
    },
    {
      key: 'role',
      label: tInvitation('role'),
      // turystack:if localized_content
      selector: (row) => row.role.name,
      // turystack:else
      selector: (row) => nameOf(row.role),
      // turystack:end
      width: 150,
    },
    {
      key: 'status',
      label: tInvitation('statusLabel'),
      selector: (row) => <InvitationStatus status={row.status} />,
      sorter: true,
      width: 110,
    },
    {
      key: 'created_at',
      label: tInvitation('sent'),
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
    actionsColumn,
  ]

  return (
    <Card>
      <Card.Content>
        <Flex align="stretch" direction="column" gap="md">
          {awaitsOwner && organization.data ? (
            <Flex justify="end">
              <InviteFirstOwnerAction organization={organization.data} />
            </Flex>
          ) : null}
          <Table
            activeKey={invitation}
            columns={columns}
            density="compact"
            emptySection={
              <EmptyState
                description={t('noInvitationsDescription')}
                size="sm"
                title={t('noInvitations')}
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
            layoutWidth={800}
            onRowClick={handleView}
            onSortChange={sorting.onSortChange}
            outcome={outcome}
            pagination={
              query.data
                ? pagerOf(
                    query.data.meta,
                    handlePage,
                    pageSizesOf(organizationInvitationListQuery),
                  )
                : undefined
            }
            sort={sorting.sort}
          />
        </Flex>
        <OrganizationInvitationSheet
          invitationId={invitation}
          onDismiss={handleDismiss}
          organizationId={organizationId}
        />
      </Card.Content>
    </Card>
  )
}
