// turystack:if company
import type { TeamMember as Member } from '@/~sdk/types/team-member'
// turystack:else
import type { Member } from '@/~sdk/types/member'
// turystack:end

export type MemberActionsProps = {
  member: Member
  onView: (member: Member) => void
}
