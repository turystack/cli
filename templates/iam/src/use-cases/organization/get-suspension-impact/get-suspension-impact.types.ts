// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type { Organization } from '@/entities/organization/index.js'

export type GetSuspensionImpactInput = Pick<Organization, 'organization_id'> & {
  action: 'suspend'
}

export type GetSuspensionImpactOptions = {
  reader: IamMembershipReader
}
