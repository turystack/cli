// turystack:file-if !company_invite_only
import type { OwnOrganization } from '@/~sdk/types/own-organization'

export type OrganizationCreateFormProps = {
  onCancel: () => void
  onCreated: (organization: OwnOrganization) => Promise<unknown>
  onDirtyChange: (dirty: boolean) => void
}
