import { createFileRoute } from '@tanstack/react-router'

import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'
import {
  ApplicationList,
  ApplicationPage,
  ApplicationProtectedSection,
  // turystack:if !customer_by_team
  type ListSearch,
  // turystack:end
} from '__SCOPE__/web-ui'

// turystack:if customer_by_team
import { UserCreateDialog } from '@/features/users/components/user-create-dialog/user-create-dialog'
// turystack:end
import { UserTable } from '@/features/users/components/user-table/user-table'
import type { UserRow } from '@/features/users/components/user-table/user-table.types'
import { UsersPageHeader } from '@/features/users/components/users-page-header/users-page-header'
import { UsersToolbar } from '@/features/users/components/users-toolbar/users-toolbar'
// turystack:if customer_by_team
import { NEW_USER } from '@/features/users/support/users/users.constants'
import {
  userListQuery,
  type UsersSearch,
} from '@/features/users/support/users/users.query'
// turystack:else
import { userListQuery } from '@/features/users/support/users/users.query'
// turystack:end

export const Route = createFileRoute('/_app/users/')({
  component: UsersRoute,
  // turystack:if customer_by_team
  validateSearch: (raw: Record<string, unknown>): UsersSearch => ({
    ...Object.fromEntries(
      toSearchParameters(
        userListQuery,
        fromSearchParameters(userListQuery, raw as Record<string, string>),
      ),
    ),
    user: raw.user === NEW_USER ? NEW_USER : undefined,
  }),
  // turystack:else
  validateSearch: (raw: Record<string, unknown>): ListSearch =>
    Object.fromEntries(
      toSearchParameters(
        userListQuery,
        fromSearchParameters(userListQuery, raw as Record<string, string>),
      ),
    ),
  // turystack:end
})

function UsersRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  // turystack:if customer_by_team
  function handleSearchChange(next: UsersSearch) {
  // turystack:else
  function handleSearchChange(next: ListSearch) {
  // turystack:end
    void navigate({
      search: next,
    })
  }

  function handleView(user: UserRow) {
    void navigate({
      params: {
        userId: user.user_id,
      },
      to: '/users/$userId',
    })
  }

  // turystack:if customer_by_team
  function handleCreate() {
    void navigate({
      search: {
        ...search,
        user: NEW_USER,
      },
    })
  }

  function handleCloseCreate() {
    void navigate({
      search: {
        ...search,
        user: undefined,
      },
    })
  }

  // turystack:end
  return (
    <ApplicationPage>
      {/* turystack:if customer_by_team */}
      <UsersPageHeader onCreate={handleCreate} />
      {/* turystack:else */}
      <UsersPageHeader />
      {/* turystack:end */}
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
      {/* turystack:if customer_by_team */}
      <UserCreateDialog
        onClose={handleCloseCreate}
        open={search.user === NEW_USER}
      />
      {/* turystack:end */}
    </ApplicationPage>
  )
}
