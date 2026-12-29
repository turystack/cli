import type { IamInvitationReader } from '@/database.readers.js'
import type { InvitationToken } from '@/entities/invitation/index.js'

export type GetAcceptableInvitationInput = {
  token: InvitationToken
}

export type GetAcceptableInvitationOptions = {
  // An acceptance holds the row until it ends: a new link or a revocation waits for it, or is read by it.
  lock?: 'update'
  reader: IamInvitationReader
}
