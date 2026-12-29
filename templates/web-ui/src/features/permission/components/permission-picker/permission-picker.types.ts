import type { BasePermission } from '@/register.js'

export type PermissionPickerProps<Permission extends BasePermission> = {
  /** The permissions that may be granted, in the order the catalogue lists them. */
  permissions: readonly Permission[]
  /** What the role holds now: Reset goes back to it. */
  saved: readonly string[]
  /** The keys ticked. */
  granted: readonly string[]
  onGrantedChange: (granted: string[]) => void
}
