import type { IamInvitationReader } from '@/database.readers.js'
import type { Invitation } from '@/entities/invitation/index.js'
import type { User } from '@/entities/user/index.js'

export type ClaimInvitationInput = Pick<Invitation, 'invitation_id'> & {
  user_id: User['user_id']
}

export type ClaimInvitationOptions = {
  reader: IamInvitationReader
}
