// turystack:file-if workspaces
import type { ActionImpactProps } from '@turystack/react-ui'

import type { Workspace } from '@/~sdk/types/workspace'

export type WorkspaceDeletionProps = Required<
  Pick<ActionImpactProps, 'onClose' | 'open'>
> & {
  workspace: Pick<Workspace, 'name' | 'workspace_id'>
}
