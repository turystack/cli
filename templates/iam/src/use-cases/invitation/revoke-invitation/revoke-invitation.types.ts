import type { IamInvitationReader } from '@/database.readers.js'
import type { Invitation } from '@/entities/invitation/index.js'

export type RevokeInvitationInput = Pick<
  Invitation,
  'invitation_id' | 'organization_id'
>

export type RevokeInvitationOptions = {
  reader: IamInvitationReader
}
