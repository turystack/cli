// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type { Membership } from '@/entities/membership/index.js'

export type DeleteOrganizationMembershipsInput = Pick<
  Membership,
  'organization_id'
>

export type DeleteOrganizationMembershipsOptions = {
  reader: IamMembershipReader
}
