// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type { Membership } from '@/entities/membership/index.js'
import type { OrganizationKind } from '@/entities/organization/index.js'

export type GetMembershipScopeInput = Pick<Membership, 'organization_id' | 'user_id'> & {
  organization_kind: OrganizationKind | null
// turystack:if workspaces
  workspace_id?: Membership['workspace_id']
// turystack:end
}

export type GetMembershipScopeOptions = {
  reader: IamMembershipReader
}
