import { Entity, EntityOf } from '@turystack/entity'


import {
  permissionKeySchema,
  permissionSchema,
} from '@/entities/permission/permission.schema.js'
import type {
  PermissionAudience,
  PermissionKey,
} from '@/entities/permission/permission.types.js'

@Entity('iam.permission')
export class Permission extends EntityOf(permissionSchema) {
  isFor(audience: PermissionAudience): boolean {
    return this.audience === audience
  }

  // A key a session or a row holds counts only when the catalogue still ships it.
  static isKey(key: string): key is PermissionKey {
    const parsed = permissionKeySchema.safeParse(key)

    return parsed.success
  }
}
