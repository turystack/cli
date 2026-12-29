// turystack:file-if workspaces
import type { IamWorkspaceReader } from '@/database.readers.js'
import type { Workspace } from '@/entities/workspace/index.js'

export type UpdateWorkspaceInput = Pick<
  Workspace,
  'name' | 'organization_id' | 'workspace_id'
>

export type UpdateWorkspaceOptions = {
  reader: IamWorkspaceReader
}
