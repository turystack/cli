import type { MemberToolbarProps } from '@/features/members/components/member-toolbar/member-toolbar.types'
import { MemberListToolbar } from '@/features/members/components/member-list-toolbar/member-list-toolbar'

export function MemberToolbar({
  onSearchChange,
  search,
}: MemberToolbarProps) {
  return (
    <MemberListToolbar
      onSearchChange={onSearchChange}
      search={search}
      words="iam.members"
    />
  )
}
