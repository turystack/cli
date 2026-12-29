import type { MembersSearch } from '@/features/members/support/members/members.query'

export type MembershipToolbarProps = {
  onSearchChange: (search: MembersSearch) => void
  search: MembersSearch
}
