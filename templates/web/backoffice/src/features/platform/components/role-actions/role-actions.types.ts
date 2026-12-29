import type { PlatformRole } from '@/~sdk/types/platform-role'

export type RoleActionsProps = {
  onEdit: (role: PlatformRole) => void
  onView: (role: PlatformRole) => void
  role: PlatformRole
}
