import type { MembersSearch } from '@/features/members/support/members/members.query'

export type MemberTableProps = {
  onSearchChange: (search: MembersSearch) => void
  search: MembersSearch
}
