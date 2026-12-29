// turystack:if localized_content
import type { ContentTexts } from '__SCOPE__/database'

// turystack:end
import type { PermissionKey } from '@/entities/permission/index.js'
import type { Role, ShippedRoleKey } from '@/entities/role/index.js'

// turystack:if localized_content
export type RoleSeed = Pick<Role, 'audience'> & {
  description: ContentTexts
  key: ShippedRoleKey
  name: ContentTexts
// turystack:else
export type RoleSeed = Pick<Role, 'audience' | 'name'> & {
  description: NonNullable<Role['description']>
  key: ShippedRoleKey
// turystack:end
  permissions: PermissionKey[]
}
