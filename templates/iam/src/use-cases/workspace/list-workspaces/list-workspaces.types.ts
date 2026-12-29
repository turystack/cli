// turystack:file-if workspaces
import type { IamWorkspaceReader } from '@/database.readers.js'
import type {
  Workspace,
  WorkspaceListQuery,
} from '@/entities/workspace/index.js'

export type ListWorkspacesInput = Pick<Workspace, 'organization_id'> & {
  query: WorkspaceListQuery
}

export type ListWorkspacesOptions = {
  reader: IamWorkspaceReader
}
