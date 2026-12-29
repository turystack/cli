// turystack:file-if workspaces
import type { IamWorkspaceReader } from '@/database.readers.js'
import type { Workspace } from '@/entities/workspace/index.js'

export type DeleteOrganizationWorkspacesInput = Pick<
  Workspace,
  'organization_id'
>

export type DeleteOrganizationWorkspacesOptions = {
  reader: IamWorkspaceReader
}
