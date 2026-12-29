// turystack:file-if company_invite_only
import type { PlatformOrganization } from '@/~sdk/types/platform-organization'
import type { OrganizationSearch } from '@/features/platform/support/organizations/organizations.query'

export type OrganizationInvitationsCardProps = {
  onSearchChange: (search: OrganizationSearch) => void
  organizationId: string
  search: OrganizationSearch
}

export type InviteFirstOwnerActionProps = {
  organization: PlatformOrganization
}
