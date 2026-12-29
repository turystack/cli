import type { IamInvitationReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'
import type {
  Invitation,
  InvitationListQuery,
} from '@/entities/invitation/index.js'

export type ListInvitationsInput = Pick<Invitation, 'organization_id'> & {
  // Whose authority the verdicts are read for.
  actor: Actor
  query: InvitationListQuery
}

export type ListInvitationsOptions = {
  reader: IamInvitationReader
}
