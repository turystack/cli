import type { MembersSearch } from '@/features/members/support/members/members.query'

export type MembershipTableProps = {
  onSearchChange: (search: MembersSearch) => void
  search: MembersSearch
}
