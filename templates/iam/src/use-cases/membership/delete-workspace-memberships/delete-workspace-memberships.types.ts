// turystack:file-if workspaces
import type { IamMembershipReader } from '@/database.readers.js'
import type { Membership } from '@/entities/membership/index.js'

export type DeleteWorkspaceMembershipsInput = {
  workspace_id: NonNullable<Membership['workspace_id']>
}

export type DeleteWorkspaceMembershipsOptions = {
  reader: IamMembershipReader
}
