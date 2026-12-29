import type { UserMembershipRow } from '@/features/platform/components/user-memberships-card/user-memberships-card.types'

export type UserMembershipActionsProps = {
  membership: UserMembershipRow
  onView: (membership: UserMembershipRow) => void
}
