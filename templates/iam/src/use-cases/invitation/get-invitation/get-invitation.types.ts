import type { IamInvitationReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'
import type { Invitation } from '@/entities/invitation/index.js'

export type GetInvitationInput = Pick<
  Invitation,
  'invitation_id' | 'organization_id'
> & {
  // Whose authority the verdicts are read for.
  actor: Actor
}

export type GetInvitationOptions = {
  lock?: 'update'
  reader: IamInvitationReader
}
