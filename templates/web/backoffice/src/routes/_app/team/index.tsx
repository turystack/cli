import { createFileRoute } from '@tanstack/react-router'

import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'

import { InvitationDialog } from '@/features/members/components/invitation-dialog/invitation-dialog'
import { InvitationSheet } from '@/features/members/components/invitation-sheet/invitation-sheet'
import { InvitationTable } from '@/features/members/components/invitation-table/invitation-table'
import { InvitationsToolbar } from '@/features/members/components/invitations-toolbar/invitations-toolbar'
import { MemberSheet } from '@/features/members/components/member-sheet/member-sheet'
import { MemberTable } from '@/features/members/components/member-table/member-table'
import { MemberToolbar } from '@/features/members/components/member-toolbar/member-toolbar'
import { invitationListQuery } from '@/features/members/support/invitations/invitations.query'
import {
  NEW_INVITATION,
  PENDING_TAB,
} from '@/features/members/support/members/members.constants'
import { memberListQuery } from '@/features/members/support/members/members.query'
import { RoleSheet } from '@/features/platform/components/role-sheet/role-sheet'
import { RoleTable } from '@/features/platform/components/role-table/role-table'
import { RolesToolbar } from '@/features/platform/components/roles-toolbar/roles-toolbar'
import { TeamPageHeader } from '@/features/platform/components/team-page-header/team-page-header'
import { TeamTabs } from '@/features/platform/components/team-tabs/team-tabs'
import { ROLES_TAB } from '@/features/platform/support/platform/platform.constants'
import {
  EDIT_ROLE,
  NEW_ROLE,
} from '@/features/platform/support/roles/roles.constants'
import { roleListQuery } from '@/features/platform/support/roles/roles.query'
import {
  membersSearchOf,
  rolesSearchOf,
  type TeamSearch,
  type TeamTab,
} from '@/features/platform/support/team/team.search'
import {
  ApplicationList,
  ApplicationPage,
  ApplicationProtectedSection,
} from '__SCOPE__/web-ui'

export const Route = createFileRoute('/_app/team/')({
  component: TeamRoute,
  validateSearch: (raw: Record<string, unknown>): TeamSearch => ({
    ...Object.fromEntries(
      raw.tab === ROLES_TAB
        ? toSearchParameters(
            roleListQuery,
            fromSearchParameters(roleListQuery, raw as Record<string, string>),
          )
        : raw.tab === PENDING_TAB
          ? toSearchParameters(
              invitationListQuery,
              fromSearchParameters(
                invitationListQuery,
                raw as Record<string, string>,
              ),
            )
          : toSearchParameters(
              memberListQuery,
              fromSearchParameters(
                memberListQuery,
                raw as Record<string, string>,
              ),
            ),
    ),
    invitation: typeof raw.invitation === 'string' ? raw.invitation : undefined,
    member: typeof raw.member === 'string' ? raw.member : undefined,
    mode: raw.mode === EDIT_ROLE ? EDIT_ROLE : undefined,
    role: typeof raw.role === 'string' ? raw.role : undefined,
    tab:
      raw.tab === PENDING_TAB || raw.tab === ROLES_TAB ? raw.tab : undefined,
  }),
})

function TeamRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const membersSearch = membersSearchOf(search)
  const rolesSearch = rolesSearchOf(search)

  function handleSearchChange(next: TeamSearch) {
    void navigate({
      search: next,
    })
  }

  function handleTabChange(tab: TeamTab) {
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

  function handleCreateRole() {
    void navigate({
      search: {
        ...search,
        mode: undefined,
        role: NEW_ROLE,
      },
    })
  }

  function handleCloseRole() {
    void navigate({
      search: {
        ...search,
        mode: undefined,
        role: undefined,
      },
    })
  }

  return (
    <ApplicationPage>
      <TeamPageHeader
        onCreateRole={handleCreateRole}
        onInvite={handleInvite}
        tab={search.tab}
      />
      <TeamTabs
        invitations={
          <ApplicationProtectedSection
            permissionIds={[
              'backoffice:member.read',
            ]}
          >
            <ApplicationList
              toolbar={
                <InvitationsToolbar
                  onSearchChange={handleSearchChange}
                  search={membersSearch}
                />
              }
            >
              <InvitationTable
                onInvite={handleInvite}
                onSearchChange={handleSearchChange}
                search={membersSearch}
              />
            </ApplicationList>
          </ApplicationProtectedSection>
        }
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
                  search={membersSearch}
                />
              }
            >
              <MemberTable
                onSearchChange={handleSearchChange}
                search={membersSearch}
              />
            </ApplicationList>
          </ApplicationProtectedSection>
        }
        onTabChange={handleTabChange}
        roles={
          <ApplicationProtectedSection
            permissionIds={[
              'backoffice:role.read',
            ]}
          >
            <ApplicationList
              toolbar={
                <RolesToolbar
                  kind="platform"
                  onSearchChange={handleSearchChange}
                  search={rolesSearch}
                />
              }
            >
              <RoleTable
                kind="platform"
                onSearchChange={handleSearchChange}
                search={rolesSearch}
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
      <RoleSheet
        editing={search.mode === EDIT_ROLE}
        kind="platform"
        onClose={handleCloseRole}
        openedRoleId={search.role}
      />
    </ApplicationPage>
  )
}
