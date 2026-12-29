// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type { Membership } from '@/entities/membership/index.js'

export type FindMembershipInput = Pick<Membership, 'organization_id' | 'user_id'>

export type FindMembershipOptions = {
  reader: IamMembershipReader
}
