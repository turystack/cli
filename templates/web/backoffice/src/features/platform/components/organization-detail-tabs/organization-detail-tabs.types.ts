import type { ReactNode } from 'react'

import type { OrganizationTab } from '@/features/platform/support/organizations/organizations.query'

export type OrganizationDetailTabsProps = {
// turystack:if company_invite_only
  invitations: ReactNode
// turystack:end
  members: ReactNode
  onTabChange: (tab: OrganizationTab) => void
  organizationId: string
  overview: ReactNode
  tab: OrganizationTab
}
