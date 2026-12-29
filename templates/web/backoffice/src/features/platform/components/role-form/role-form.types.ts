// turystack:if localized_content
import type { PlatformRoleDetail } from '@/~sdk/types/platform-role-detail'
// turystack:else
import type { PlatformRole } from '@/~sdk/types/platform-role'
// turystack:end
import type { PeopleKind } from '@/features/platform/support/platform/platform.types'

export type RoleFormMode =
  | {
      mode: 'create'
    }
  | {
      mode: 'edit'
      // turystack:if localized_content
      role: PlatformRoleDetail
      // turystack:else
      role: PlatformRole
      // turystack:end
    }

export type RoleFormProps = RoleFormMode & {
  kind: PeopleKind
  onCancel?: () => void
  onDirtyChange?: (dirty: boolean) => void
  // turystack:if localized_content
  onSaved?: (role: PlatformRoleDetail) => void
  // turystack:else
  onSaved?: (role: PlatformRole) => void
  // turystack:end
}
