// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type { Membership } from '@/entities/membership/index.js'

export type DeleteUserMembershipsInput = Pick<Membership, 'user_id'>

export type DeleteUserMembershipsOptions = {
  reader: IamMembershipReader
}
