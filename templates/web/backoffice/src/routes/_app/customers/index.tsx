import { createFileRoute } from '@tanstack/react-router'

import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'

import { PeoplePageHeader } from '@/features/platform/components/people-page-header/people-page-header'
import { PeopleTabs } from '@/features/platform/components/people-tabs/people-tabs'
import { RoleSheet } from '@/features/platform/components/role-sheet/role-sheet'
import { RoleTable } from '@/features/platform/components/role-table/role-table'
import { RolesToolbar } from '@/features/platform/components/roles-toolbar/roles-toolbar'
import { UserTable } from '@/features/platform/components/user-table/user-table'
import type { UserRow } from '@/features/platform/components/user-table/user-table.types'
import { UsersToolbar } from '@/features/platform/components/users-toolbar/users-toolbar'
import { ROLES_TAB } from '@/features/platform/support/platform/platform.constants'
import type {
  PeopleSearch,
  PeopleTab,
} from '@/features/platform/support/platform/platform.types'
import {
  EDIT_ROLE,
  NEW_ROLE,
} from '@/features/platform/support/roles/roles.constants'
import { roleListQuery } from '@/features/platform/support/roles/roles.query'
import { userListQuery } from '@/features/platform/support/users/users.query'
import {
  ApplicationList,
  ApplicationPage,
  ApplicationProtectedSection,
} from '__SCOPE__/web-ui'

export const Route = createFileRoute('/_app/customers/')({
  component: CustomersRoute,
  validateSearch: (raw: Record<string, unknown>): PeopleSearch => ({
    ...Object.fromEntries(
      raw.tab === ROLES_TAB
        ? toSearchParameters(
            roleListQuery,
            fromSearchParameters(roleListQuery, raw as Record<string, string>),
          )
        : toSearchParameters(
            userListQuery,
            fromSearchParameters(userListQuery, raw as Record<string, string>),
          ),
    ),
    mode: raw.mode === EDIT_ROLE ? EDIT_ROLE : undefined,
    role: typeof raw.role === 'string' ? raw.role : undefined,
    tab: raw.tab === ROLES_TAB ? ROLES_TAB : undefined,
  }),
})

function CustomersRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  function handleSearchChange(next: PeopleSearch) {
    void navigate({
      search: next,
    })
  }

  function handleTabChange(tab: PeopleTab) {
    void navigate({
      search: {
        tab,
      },
    })
  }

  function handleView(user: UserRow) {
    void navigate({
      params: {
        userId: user.user_id,
      },
      to: '/customers/$userId',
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
      <PeoplePageHeader onCreateRole={handleCreateRole} tab={search.tab} />
      <PeopleTabs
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
                  kind="customer"
                  onSearchChange={handleSearchChange}
                  search={search}
                />
              }
            >
              <RoleTable
                kind="customer"
                onSearchChange={handleSearchChange}
                search={search}
              />
            </ApplicationList>
          </ApplicationProtectedSection>
        }
        tab={search.tab}
        users={
          <ApplicationProtectedSection
            permissionIds={[
              'backoffice:user.read',
            ]}
          >
            <ApplicationList
              toolbar={
                <UsersToolbar
                  onSearchChange={handleSearchChange}
                  search={search}
                />
              }
            >
              <UserTable
                onSearchChange={handleSearchChange}
                onView={handleView}
                search={search}
              />
            </ApplicationList>
          </ApplicationProtectedSection>
        }
      />
      <RoleSheet
        editing={search.mode === EDIT_ROLE}
        kind="customer"
        onClose={handleCloseRole}
        openedRoleId={search.role}
      />
    </ApplicationPage>
  )
}
