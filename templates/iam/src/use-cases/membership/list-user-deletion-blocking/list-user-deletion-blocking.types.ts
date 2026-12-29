// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

export type ListUserDeletionBlockingInput = Pick<User, 'user_id'>

export type ListUserDeletionBlockingOptions = {
  reader: IamMembershipReader
}
