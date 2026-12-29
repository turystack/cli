// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type { Membership } from '@/entities/membership/index.js'

// turystack:if workspaces
export type ListAdministratorUserIdsInput =
  | {
      organization_id: Membership['organization_id']
    }
  | {
      workspace_id: NonNullable<Membership['workspace_id']>
    }
// turystack:else
export type ListAdministratorUserIdsInput = Pick<Membership, 'organization_id'>
// turystack:end

export type ListAdministratorUserIdsOptions = {
  reader: IamMembershipReader
}
