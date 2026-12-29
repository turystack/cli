import { createFileRoute } from '@tanstack/react-router'

import { fromSearchParameters, toSearchParameters } from '@turystack/query-dsl'
import { Page } from '@turystack/react-ui'

import { OrganizationDetailTabs } from '@/features/platform/components/organization-detail-tabs/organization-detail-tabs'
import { OrganizationDetailsCard } from '@/features/platform/components/organization-details-card/organization-details-card'
// turystack:if company_invite_only
import { OrganizationInvitationsCard } from '@/features/platform/components/organization-invitations-card/organization-invitations-card'
// turystack:end
import { OrganizationMembersCard } from '@/features/platform/components/organization-members-card/organization-members-card'
import type { OrganizationMemberRow } from '@/features/platform/components/organization-members-card/organization-members-card.types'
import { OrganizationPageHeader } from '@/features/platform/components/organization-page-header/organization-page-header'
import {
// turystack:if company_invite_only
  organizationInvitationListQuery,
// turystack:end
  organizationMemberListQuery,
  type OrganizationSearch,
  type OrganizationTab,
} from '@/features/platform/support/organizations/organizations.query'
// turystack:if company_invite_only
import {
  INVITATIONS_TAB,
  MEMBERS_TAB,
  USER_PAGE_OF,
} from '@/features/platform/support/platform/platform.constants'
// turystack:else
import {
  MEMBERS_TAB,
  USER_PAGE_OF,
} from '@/features/platform/support/platform/platform.constants'
// turystack:end
import type { PeopleKind } from '@/features/platform/support/platform/platform.types'
import { ApplicationPage, ApplicationProtectedSection } from '__SCOPE__/web-ui'

// turystack:if company_invite_only
// Each tab lists its own, in its own order.
function searchOf(raw: Record<string, unknown>): OrganizationSearch {
  const address = raw as Record<string, string>

  if (raw.tab === INVITATIONS_TAB) {
    return {
      ...Object.fromEntries(
        toSearchParameters(
          organizationInvitationListQuery,
          fromSearchParameters(organizationInvitationListQuery, address),
        ),
      ),
      invitation:
        typeof raw.invitation === 'string' ? raw.invitation : undefined,
      tab: INVITATIONS_TAB,
    }
  }

  return {
    ...Object.fromEntries(
      toSearchParameters(
        organizationMemberListQuery,
        fromSearchParameters(organizationMemberListQuery, address),
      ),
    ),
    tab: raw.tab === MEMBERS_TAB ? MEMBERS_TAB : undefined,
  }
}

// turystack:end
export const Route = createFileRoute('/_app/organizations/$organizationId')({
  component: OrganizationRoute,
// turystack:if company_invite_only
  validateSearch: searchOf,
// turystack:else
  validateSearch: (raw: Record<string, unknown>): OrganizationSearch => ({
    ...Object.fromEntries(
      toSearchParameters(
        organizationMemberListQuery,
        fromSearchParameters(
          organizationMemberListQuery,
          raw as Record<string, string>,
        ),
      ),
    ),
    tab: raw.tab === MEMBERS_TAB ? MEMBERS_TAB : undefined,
  }),
// turystack:end
})

function OrganizationRoute() {
  const { organizationId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  function handleSearchChange(next: OrganizationSearch) {
    void navigate({
      search: next,
    })
  }

  function handleViewMember(member: OrganizationMemberRow, kind: PeopleKind) {
    void navigate({
      params: {
        userId: member.user.user_id,
      },
      to: USER_PAGE_OF[kind],
    })
  }

  function handleTabChange(tab: OrganizationTab) {
    void navigate({
      search: {
        tab,
      },
    })
  }

  return (
    <ApplicationPage>
      <OrganizationPageHeader
        listHref="/organizations"
        organizationId={organizationId}
      />
      <Page.Content>
        <ApplicationProtectedSection
          permissionIds={[
            'backoffice:organization.read',
          ]}
        >
          <OrganizationDetailTabs
// turystack:if company_invite_only
            invitations={
              <OrganizationInvitationsCard
                onSearchChange={handleSearchChange}
                organizationId={organizationId}
                search={search}
              />
            }
// turystack:end
            members={
              <OrganizationMembersCard
                onSearchChange={handleSearchChange}
                onView={handleViewMember}
                organizationId={organizationId}
                search={search}
              />
            }
            onTabChange={handleTabChange}
            organizationId={organizationId}
            overview={<OrganizationDetailsCard organizationId={organizationId} />}
            tab={search.tab}
          />
        </ApplicationProtectedSection>
      </Page.Content>
    </ApplicationPage>
  )
}
