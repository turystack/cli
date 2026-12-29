// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type { Actor } from '@/support/iam.authority.js'

import type { Membership } from '@/entities/membership/index.js'

export type GetMembershipImpactInput = Pick<
  Membership,
  'membership_id' | 'organization_id'
> & {
  action: 'delete'
  actor: Actor
}

export type GetMembershipImpactOptions = {
  reader: IamMembershipReader
}
