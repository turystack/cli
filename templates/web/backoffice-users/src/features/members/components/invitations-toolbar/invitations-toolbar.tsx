import type { InvitationsToolbarProps } from '@/features/members/components/invitations-toolbar/invitations-toolbar.types'
import { MemberListToolbar } from '@/features/members/components/member-list-toolbar/member-list-toolbar'

export function InvitationsToolbar({
  onSearchChange,
  search,
}: InvitationsToolbarProps) {
  return (
    <MemberListToolbar
      onSearchChange={onSearchChange}
      search={search}
      words="iam.invitations"
    />
  )
}
