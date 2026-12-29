import type { Role } from '@/~sdk/types/role'

export type RoleActionsProps = {
  onEdit: (role: Role) => void
  onView: (role: Role) => void
  role: Role
}
