// turystack:if localized_content
import type { RoleDetail } from '@/~sdk/types/role-detail'
// turystack:else
import type { Role } from '@/~sdk/types/role'
// turystack:end

export type RoleFormMode =
  | {
      mode: 'create'
    }
  | {
      mode: 'edit'
      // turystack:if localized_content
      role: RoleDetail
      // turystack:else
      role: Role
      // turystack:end
    }

export type RoleFormProps = RoleFormMode & {
  onCancel?: () => void
  onDirtyChange?: (dirty: boolean) => void
  // turystack:if localized_content
  onSaved?: (role: RoleDetail) => void
  // turystack:else
  onSaved?: (role: Role) => void
  // turystack:end
}
