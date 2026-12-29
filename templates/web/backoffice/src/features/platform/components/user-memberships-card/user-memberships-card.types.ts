import type { ListUserMembershipsData } from '@/~sdk/user/list-user-memberships'
import type { UserSearch } from '@/features/platform/support/platform/platform.types'

export type UserMembershipRow = ListUserMembershipsData['data'][number]

export type UserMembershipsCardProps = {
  onSearchChange: (search: UserSearch) => void
  onView: (membership: UserMembershipRow) => void
  search: UserSearch
  userId: string
}
