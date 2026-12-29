import { useTranslations } from 'use-intl'

import type {
  DescribedPermission,
  PermissionGroupOf,
  PermissionWord,
  ShippedPermissionKey,
} from '@/hooks/use-permission-text/use-permission-text.types.js'
import type { BasePermission } from '@/register.js'
import { chosenPermissionsOf } from '@/support/chosen-permissions/chosen-permissions.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'

function isShippedPermissionKey(key: string): key is ShippedPermissionKey {
  return SHIPPED_PERMISSION_KEYS.some((shipped) => shipped === key)
}

/**
 * A permission's words in the reader's language. The permissions the product
 * ships are stored once, in English, so their title and description come
 * from `iam.shippedPermissions.<audience>.<resource>.<action>` of the app's
 * catalogue, by key (`<audience>:<resource>.<action>`); a key the catalogue
 * does not word yet is shown as the API sent it. A group is named by
 * `iam.permissions.groups.<group>`, and an unknown one by its own value.
 */
export function usePermissionText() {
  const t = useTranslations('iam.shippedPermissions')
  const tGroups = useTranslations('iam.permissions.groups')

  function wordOfKey(key: string, part: PermissionWord): string | undefined {
    const shipped = isShippedPermissionKey(key)

    return shipped ? t(`${key.replace(':', '.')}.${part}`) : undefined
  }

  function wordOf(
    permission: DescribedPermission,
    part: PermissionWord,
  ): string {
    return wordOfKey(permission.key, part) ?? permission[part]
  }

  /** The title of a key alone; none for one the catalogue does not word yet. */
  function titleOfKey(key: string): string | undefined {
    return wordOfKey(key, 'title')
  }

  function titleOf(permission: DescribedPermission): string {
    return wordOf(permission, 'title')
  }

  function descriptionOf(permission: DescribedPermission): string {
    return wordOf(permission, 'description')
  }

  function groupNameOf(group: string): string {
    const known = tGroups.has(group)

    return known ? tGroups(group) : group
  }

  /** The permissions a person chooses, by group, each where its first sits. */
  function groupsOf<Permission extends BasePermission>(
    permissions: readonly Permission[],
  ): PermissionGroupOf<Permission>[] {
    const groups = new Map<string, PermissionGroupOf<Permission>>()

    for (const permission of chosenPermissionsOf(permissions)) {
      const group: PermissionGroupOf<Permission> = groups.get(
        permission.group,
      ) ?? {
        group: permission.group,
        permissions: [],
      }

      group.permissions.push(permission)
      groups.set(permission.group, group)
    }

    return [
      ...groups.values(),
    ]
  }

  return {
    descriptionOf,
    groupNameOf,
    groupsOf,
    titleOf,
    titleOfKey,
  }
}
