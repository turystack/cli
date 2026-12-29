import type { MembersSearch } from '@/features/members/support/members/members.query'

export type MemberListToolbarWords = 'iam.invitations' | 'iam.members'

export type MemberListToolbarProps = {
  onSearchChange: (search: MembersSearch) => void
  search: MembersSearch
  words: MemberListToolbarWords // whose search box it is
}
