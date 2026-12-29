import { createFileRoute } from '@tanstack/react-router'

import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'
import { Page } from '@turystack/react-ui'

import { UserDetailTabs } from '@/features/platform/components/user-detail-tabs/user-detail-tabs'
import { UserMembershipsCard } from '@/features/platform/components/user-memberships-card/user-memberships-card'
import type { UserMembershipRow } from '@/features/platform/components/user-memberships-card/user-memberships-card.types'
import { UserOverviewCard } from '@/features/platform/components/user-overview-card/user-overview-card'
import { UserPageHeader } from '@/features/platform/components/user-page-header/user-page-header'
import { MEMBERSHIPS_TAB } from '@/features/platform/support/platform/platform.constants'
import type {
  UserSearch,
  UserTab,
} from '@/features/platform/support/platform/platform.types'
import { userMembershipListQuery } from '@/features/platform/support/users/users.query'
import { ApplicationPage } from '__SCOPE__/web-ui'

export const Route = createFileRoute('/_app/customers/$userId')({
  component: CustomerUserRoute,
  validateSearch: (raw: Record<string, unknown>): UserSearch => ({
    ...Object.fromEntries(
      toSearchParameters(
        userMembershipListQuery,
        fromSearchParameters(
          userMembershipListQuery,
          raw as Record<string, string>,
        ),
      ),
    ),
    tab: raw.tab === MEMBERSHIPS_TAB ? MEMBERSHIPS_TAB : undefined,
  }),
})

function CustomerUserRoute() {
  const { userId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  function handleSearchChange(next: UserSearch) {
    void navigate({
      search: next,
    })
  }

  function handleViewMembership(membership: UserMembershipRow) {
    void navigate({
      params: {
        organizationId: membership.organization.organization_id,
      },
      to: '/organizations/$organizationId',
    })
  }

  function handleTabChange(tab: UserTab) {
    void navigate({
      search: {
        tab,
      },
    })
  }

  return (
    <ApplicationPage>
      <UserPageHeader
        kind="customer"
        userId={userId}
      />
      <Page.Content>
        <UserDetailTabs
          memberships={
            <UserMembershipsCard
              onSearchChange={handleSearchChange}
              onView={handleViewMembership}
              search={search}
              userId={userId}
            />
          }
          onTabChange={handleTabChange}
          overview={<UserOverviewCard userId={userId} />}
          tab={search.tab}
          userId={userId}
        />
      </Page.Content>
    </ApplicationPage>
  )
}
