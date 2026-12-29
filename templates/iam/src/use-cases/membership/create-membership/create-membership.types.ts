// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type { Membership } from '@/entities/membership/index.js'

export type CreateMembershipInput = Pick<
  Membership,
  'organization_id' | 'role_id' | 'user_id'
// turystack:if workspaces
> & {
  workspace_id?: Membership['workspace_id']
}
// turystack:else
>
// turystack:end

export type CreateMembershipOptions = {
  reader: IamMembershipReader
}
