import { createFileRoute } from '@tanstack/react-router'

import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'
import {
  ApplicationList,
  ApplicationPage,
  ApplicationProtectedSection,
} from '__SCOPE__/web-ui'

import { InvitationDialog } from '@/features/members/components/invitation-dialog/invitation-dialog'
import { InvitationSheet } from '@/features/members/components/invitation-sheet/invitation-sheet'
import { InvitationTable } from '@/features/members/components/invitation-table/invitation-table'
import { InvitationsToolbar } from '@/features/members/components/invitations-toolbar/invitations-toolbar'
import { MembersPageHeader } from '@/features/members/components/members-page-header/members-page-header'
import { MembersTabs } from '@/features/members/components/members-tabs/members-tabs'
import { MembershipSheet } from '@/features/members/components/membership-sheet/membership-sheet'
import { MembershipTable } from '@/features/members/components/membership-table/membership-table'
import { MembershipToolbar } from '@/features/members/components/membership-toolbar/membership-toolbar'
import { invitationListQuery } from '@/features/members/support/invitations/invitations.query'
import {
  NEW_INVITATION,
  PENDING_TAB,
} from '@/features/members/support/members/members.constants'
import {
  memberListQuery,
  type MembersSearch,
  type MembersTab,
} from '@/features/members/support/members/members.query'

export const Route = createFileRoute('/_app/settings/members')({
  component: MembersRoute,
  validateSearch: (raw: Record<string, unknown>): MembersSearch => ({
    ...Object.fromEntries(
      raw.tab === PENDING_TAB
        ? toSearchParameters(
            invitationListQuery,
            fromSearchParameters(
              invitationListQuery,
              raw as Record<string, string>,
            ),
          )
        : toSearchParameters(
            memberListQuery,
            fromSearchParameters(memberListQuery, raw as Record<string, string>),
          ),
    ),
    invitation: typeof raw.invitation === 'string' ? raw.invitation : undefined,
    member: typeof raw.member === 'string' ? raw.member : undefined,
    tab: raw.tab === PENDING_TAB ? PENDING_TAB : undefined,
  }),
})

function MembersRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  function handleSearchChange(next: MembersSearch) {
    void navigate({
      search: next,
    })
  }

  function handleTabChange(tab: MembersTab) {
    void navigate({
      search: {
        tab,
      },
    })
  }

  function handleInvite() {
    void navigate({
      search: {
        ...search,
        invitation: NEW_INVITATION,
      },
    })
  }

  function handleCloseInvitation() {
    void navigate({
      search: {
        ...search,
        invitation: undefined,
      },
    })
  }

  function handleCloseMember() {
    void navigate({
      search: {
        ...search,
        member: undefined,
      },
    })
  }

  return (
    <ApplicationPage>
      <MembersPageHeader onInvite={handleInvite} />
      <MembersTabs
        members={
          <ApplicationProtectedSection
            permissionIds={[
              'console:member.read',
            ]}
          >
            <ApplicationList
              toolbar={
                <MembershipToolbar
                  onSearchChange={handleSearchChange}
                  search={search}
                />
              }
            >
              <MembershipTable
                onSearchChange={handleSearchChange}
                search={search}
              />
            </ApplicationList>
          </ApplicationProtectedSection>
        }
        onTabChange={handleTabChange}
        pending={
          <ApplicationProtectedSection
            permissionIds={[
              'console:member.read',
            ]}
          >
            <ApplicationList
              toolbar={
                <InvitationsToolbar
                  onSearchChange={handleSearchChange}
                  search={search}
                />
              }
            >
              <InvitationTable
                onInvite={handleInvite}
                onSearchChange={handleSearchChange}
                search={search}
              />
            </ApplicationList>
          </ApplicationProtectedSection>
        }
        tab={search.tab}
      />
      <MembershipSheet
        membership={search.member}
        onDismiss={handleCloseMember}
      />
      <InvitationSheet
        invitation={search.invitation}
        onDismiss={handleCloseInvitation}
      />
      <InvitationDialog
        onClose={handleCloseInvitation}
        open={search.invitation === NEW_INVITATION}
      />
    </ApplicationPage>
  )
}
