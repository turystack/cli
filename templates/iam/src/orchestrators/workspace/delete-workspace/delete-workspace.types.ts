// turystack:file-if workspaces
import type { ReaderOf } from '@turystack/nestjs-context'

import type { Workspace } from '@/entities/workspace/index.js'

export type DeleteWorkspaceOrchestratorInput = Pick<
  Workspace,
  'organization_id' | 'workspace_id'
>

export type DeleteWorkspaceOrchestratorOptions = {
  reader: ReaderOf<'operator' | 'person' | 'system' | 'team'>
}
