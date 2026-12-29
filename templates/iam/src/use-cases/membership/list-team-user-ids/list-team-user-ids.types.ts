// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type { Membership } from '@/entities/membership/index.js'

// turystack:if workspaces
export type ListTeamUserIdsInput = (
  | {
      organization_id: Membership['organization_id']
    }
  | {
      workspace_id: NonNullable<Membership['workspace_id']>
    }
) & {
  // The key a person must hold there; null, the whole team.
  permission: string | null
}
// turystack:else
export type ListTeamUserIdsInput = Pick<Membership, 'organization_id'> & {
  // The key a person must hold there; null, the whole team.
  permission: string | null
}
// turystack:end

export type ListTeamUserIdsOptions = {
  reader: IamMembershipReader
}
