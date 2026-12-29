// turystack:file-if workspaces
import type { IamInvitationReader } from '@/database.readers.js'
import type { Invitation } from '@/entities/invitation/index.js'

export type RevokeWorkspaceInvitationsInput = {
  workspace_id: NonNullable<Invitation['workspace_id']>
}

export type RevokeWorkspaceInvitationsOptions = {
  reader: IamInvitationReader
}
