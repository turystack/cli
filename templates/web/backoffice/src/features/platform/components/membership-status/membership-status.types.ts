import type { ListUserMembershipsData } from '@/~sdk/user/list-user-memberships'

export type MembershipStatusValue =
  ListUserMembershipsData['data'][number]['status']

export type MembershipStatusProps = {
  status: MembershipStatusValue
}
