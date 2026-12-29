import type { MembersSearch } from '@/features/members/support/members/members.query'

export type InvitationTableProps = {
  onInvite: () => void
  onSearchChange: (search: MembersSearch) => void
  search: MembersSearch
}
