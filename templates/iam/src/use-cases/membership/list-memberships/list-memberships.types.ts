// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type {
  Membership,
  MembershipListQuery,
  UserMembershipListQuery,
} from '@/entities/membership/index.js'

// An organization's members, with what the actor may do to each.
export type ListOrganizationMembershipsInput = Pick<
  Membership,
  'organization_id'
> & {
  actor: Actor
  query: MembershipListQuery
}

// A person's memberships, across organizations.
export type ListUserMembershipsInput = Pick<Membership, 'user_id'> & {
  query: UserMembershipListQuery
}

export type ListMembershipsInput =
  | ListOrganizationMembershipsInput
  | ListUserMembershipsInput

export type ListMembershipsOptions = {
  reader: IamMembershipReader
}
