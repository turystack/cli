import type { BasePermission } from '@/register.js'

export type PermissionSummaryProps<Permission extends BasePermission> = {
  /** The keys the role grants. */
  granted: readonly string[]
  /** The catalogue the keys are read against, in its order. */
  permissions: readonly Permission[]
}
