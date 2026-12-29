// turystack:file-if workspaces
import type { Workspace } from '@/~sdk/types/workspace'

export type WorkspaceFormMode =
  | {
      mode: 'create'
    }
  | {
      mode: 'rename'
      workspace: Workspace
    }

export type WorkspaceFormProps = WorkspaceFormMode & {
  onCancel?: () => void
  onDirtyChange?: (dirty: boolean) => void
  onSaved?: (workspace: Workspace) => void
}
