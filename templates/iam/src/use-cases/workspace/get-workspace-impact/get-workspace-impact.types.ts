// turystack:file-if workspaces
import type { IamWorkspaceReader } from '@/database.readers.js'
import type { Session } from '@/entities/session/index.js'
import type { Workspace } from '@/entities/workspace/index.js'

export type GetWorkspaceImpactInput = Pick<
  Workspace,
  'organization_id' | 'workspace_id'
> & {
  action: 'delete'
  session_id?: Session['session_id']
}

export type GetWorkspaceImpactOptions = {
  reader: IamWorkspaceReader
}
