import type { ListSearch } from '__SCOPE__/web-ui'
import type { PlatformOrganization } from '@/~sdk/types/platform-organization'

export type OrganizationRow = PlatformOrganization

export type OrganizationTableProps = {
  onView: (organization: OrganizationRow) => void
  onSearchChange: (search: ListSearch) => void
  search: ListSearch
}
