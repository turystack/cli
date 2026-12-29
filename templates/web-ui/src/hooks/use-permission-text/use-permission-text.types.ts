import type { BasePermission } from '@/register.js'
import type { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'

/** A permission the product ships, by its key. */
export type ShippedPermissionKey = (typeof SHIPPED_PERMISSION_KEYS)[number]

/** The two words a permission carries. */
export type PermissionWord = 'description' | 'title'

/** A permission with the title and description the API sent. */
export type DescribedPermission = Pick<
  BasePermission,
  'description' | 'key' | 'title'
>

/** The permissions of one group, in the order the catalogue lists them. */
export type PermissionGroupOf<Permission extends BasePermission> = Pick<
  Permission,
  'group'
> & {
  permissions: Permission[]
}
