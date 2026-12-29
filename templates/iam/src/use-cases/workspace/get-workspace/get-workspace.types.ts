// turystack:file-if workspaces
import type { IamWorkspaceReader } from '@/database.readers.js'
import type { Workspace } from '@/entities/workspace/index.js'

export type GetWorkspaceInput = Pick<Workspace, 'organization_id' | 'workspace_id'>

export type GetWorkspaceOptions = {
  reader: IamWorkspaceReader
}
