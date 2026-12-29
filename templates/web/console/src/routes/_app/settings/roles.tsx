import { createFileRoute } from '@tanstack/react-router'

import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'
import {
  ApplicationList,
  ApplicationPage,
  ApplicationProtectedSection,
} from '__SCOPE__/web-ui'

import { RoleSheet } from '@/features/roles/components/role-sheet/role-sheet'
import { RoleTable } from '@/features/roles/components/role-table/role-table'
import { RolesPageHeader } from '@/features/roles/components/roles-page-header/roles-page-header'
import { RolesToolbar } from '@/features/roles/components/roles-toolbar/roles-toolbar'
import {
  EDIT_ROLE,
  NEW_ROLE,
} from '@/features/roles/support/roles/roles.constants'
import {
  roleListQuery,
  type RolesSearch,
} from '@/features/roles/support/roles/roles.query'

export const Route = createFileRoute('/_app/settings/roles')({
  component: RolesRoute,
  validateSearch: (raw: Record<string, unknown>): RolesSearch => ({
    ...Object.fromEntries(
      toSearchParameters(
        roleListQuery,
        fromSearchParameters(roleListQuery, raw as Record<string, string>),
      ),
    ),
    mode: raw.mode === EDIT_ROLE ? EDIT_ROLE : undefined,
    role: typeof raw.role === 'string' ? raw.role : undefined,
  }),
})

function RolesRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  function handleSearchChange(next: RolesSearch) {
    void navigate({
      search: next,
    })
  }

  function handleCreate() {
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
      <RolesPageHeader onCreate={handleCreate} />
      <ApplicationProtectedSection
        permissionIds={[
          'console:role.read',
        ]}
      >
        <ApplicationList
          toolbar={
            <RolesToolbar
              onSearchChange={handleSearchChange}
              search={search}
            />
          }
        >
          <RoleTable
            onSearchChange={handleSearchChange}
            search={search}
          />
        </ApplicationList>
      </ApplicationProtectedSection>
      <RoleSheet
        editing={search.mode === EDIT_ROLE}
        onClose={handleCloseRole}
        openedRoleId={search.role}
      />
    </ApplicationPage>
  )
}
