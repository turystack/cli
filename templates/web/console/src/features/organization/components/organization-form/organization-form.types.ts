import type { Organization } from '@/~sdk/types/organization'

// turystack:if workspaces
export type WorkspaceMode = Organization['workspace_mode']

// turystack:end
export type OrganizationFormProps = {
  onCancel: () => void
  onDirtyChange: (dirty: boolean) => void
  onSaved: () => void
  organization: Organization
}
