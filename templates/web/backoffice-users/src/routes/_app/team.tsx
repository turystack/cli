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
import { MemberSheet } from '@/features/members/components/member-sheet/member-sheet'
import { MemberTable } from '@/features/members/components/member-table/member-table'
import { MemberToolbar } from '@/features/members/components/member-toolbar/member-toolbar'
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

export const Route = createFileRoute('/_app/team')({
  component: TeamRoute,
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

function TeamRoute() {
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
              'backoffice:member.read',
            ]}
          >
            <ApplicationList
              toolbar={
                <MemberToolbar
                  onSearchChange={handleSearchChange}
                  search={search}
                />
              }
            >
              <MemberTable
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
              'backoffice:member.read',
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
      <MemberSheet
        onDismiss={handleCloseMember}
        openedMemberId={search.member}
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
