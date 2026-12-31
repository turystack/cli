// turystack:file-if company && open_sign_up && sign_in_social
import type { IamMembershipReader } from '@/database.readers.js'
import type { Membership } from '@/entities/membership/index.js'

export type ListCustomerMembershipsByUserIdInput = Pick<Membership, 'user_id'>

export type ListCustomerMembershipsByUserIdOptions = {
  reader: IamMembershipReader
}
