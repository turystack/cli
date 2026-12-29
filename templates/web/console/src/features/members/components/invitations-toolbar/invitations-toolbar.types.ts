import type { MembersSearch } from '@/features/members/support/members/members.query'

export type InvitationsToolbarProps = {
  onSearchChange: (search: MembersSearch) => void
  search: MembersSearch
}
