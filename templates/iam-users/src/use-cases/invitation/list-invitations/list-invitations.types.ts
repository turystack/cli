import type { IamInvitationReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'
import type { InvitationListQuery } from '@/entities/invitation/index.js'

export type ListInvitationsInput = {
  // Whose authority the verdicts are read for.
  actor: Actor
  query: InvitationListQuery
}

export type ListInvitationsOptions = {
  reader: IamInvitationReader
}
