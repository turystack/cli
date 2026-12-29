import type { Member } from '@/~sdk/types/member'
import type { OrganizationSearch } from '@/features/platform/support/organizations/organizations.query'
import type { PeopleKind } from '@/features/platform/support/platform/platform.types'

export type OrganizationMemberRow = Member

export type OrganizationMembersCardProps = {
  onSearchChange: (search: OrganizationSearch) => void
  onView: (member: OrganizationMemberRow, kind: PeopleKind) => void
  organizationId: string
  search: OrganizationSearch
}
