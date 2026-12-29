// turystack:file-if company
import type { IamInvitationReader } from '@/database.readers.js'
import type { Invitation } from '@/entities/invitation/index.js'

export type RevokeOrganizationInvitationsInput = Pick<
  Invitation,
  'organization_id'
>

export type RevokeOrganizationInvitationsOptions = {
  reader: IamInvitationReader
}
