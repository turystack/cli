// turystack:file-if invite_link
import type { IamInvitationReader } from '@/database.readers.js'
import type { Invitation, InvitationToken } from '@/entities/invitation/index.js'

export type VerifyInvitationInput = Pick<Invitation, 'invitation_id'> & {
  // The one a code just proved.
  contact: string
  token: InvitationToken
}

export type VerifyInvitationOptions = {
  reader: IamInvitationReader
}
