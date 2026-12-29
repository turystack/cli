// turystack:file-if workspaces
import type { IamWorkspaceReader } from '@/database.readers.js'
import type { Workspace } from '@/entities/workspace/index.js'

export type CreateWorkspaceInput = Pick<Workspace, 'name' | 'organization_id'> & {
  // The one an organization is born with, where a session lands.
  is_default?: Workspace['is_default']
}

export type CreateWorkspaceOptions = {
  reader: IamWorkspaceReader
}
