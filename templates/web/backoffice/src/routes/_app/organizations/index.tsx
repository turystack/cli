import { createFileRoute } from '@tanstack/react-router'

import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'
import { OrganizationTable } from '@/features/platform/components/organization-table/organization-table'
import type { OrganizationRow } from '@/features/platform/components/organization-table/organization-table.types'
import { OrganizationsPageHeader } from '@/features/platform/components/organizations-page-header/organizations-page-header'
import { OrganizationsToolbar } from '@/features/platform/components/organizations-toolbar/organizations-toolbar'
import { organizationListQuery } from '@/features/platform/support/organizations/organizations.query'
import {
  ApplicationList,
  ApplicationPage,
  ApplicationProtectedSection,
  type ListSearch,
} from '__SCOPE__/web-ui'

export const Route = createFileRoute('/_app/organizations/')({
  component: OrganizationsRoute,
  validateSearch: (raw: Record<string, unknown>): ListSearch =>
    Object.fromEntries(
      toSearchParameters(
        organizationListQuery,
        fromSearchParameters(organizationListQuery, raw as Record<string, string>),
      ),
    ),
})

function OrganizationsRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  function handleSearchChange(next: ListSearch) {
    void navigate({
      search: next,
    })
  }

  function handleView(organization: OrganizationRow) {
    void navigate({
      params: {
        organizationId: organization.organization_id,
      },
      to: '/organizations/$organizationId',
    })
  }

  return (
    <ApplicationPage>
      <OrganizationsPageHeader />
      <ApplicationProtectedSection
        permissionIds={[
          'backoffice:organization.read',
        ]}
      >
        <ApplicationList
          toolbar={
            <OrganizationsToolbar
              onSearchChange={handleSearchChange}
              search={search}
            />
          }
        >
          <OrganizationTable
            onView={handleView}
            onSearchChange={handleSearchChange}
            search={search}
          />
        </ApplicationList>
      </ApplicationProtectedSection>
    </ApplicationPage>
  )
}
