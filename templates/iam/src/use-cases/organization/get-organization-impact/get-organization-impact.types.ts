// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type { Organization } from '@/entities/organization/index.js'
import type { User } from '@/entities/user/index.js'

export type GetOrganizationImpactInput = Pick<
  Organization,
  'organization_id'
> & {
  action: 'delete'
  user_id: User['user_id']
}

export type GetOrganizationImpactOptions = {
  reader: IamMembershipReader
}
