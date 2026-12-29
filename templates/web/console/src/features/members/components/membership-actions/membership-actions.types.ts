import type { Member } from '@/~sdk/types/member'

export type MembershipActionsProps = {
  member: Member
  onView: (member: Member) => void
}
