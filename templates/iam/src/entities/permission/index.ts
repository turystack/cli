export {
  ALWAYS_GRANTED_KEYS,
  AUDIENCE_ACCESS,
  PERMISSION,
  PERMISSION_CATALOGUE_PAGE_MAX,
  PERMISSION_GROUPS,
  PERMISSION_KEYS,
  PERMISSIONS,
} from '@/entities/permission/permission.constants.js'
export { Permission } from '@/entities/permission/permission.entity.js'
export { mockPermission } from '@/entities/permission/permission.mock.js'
export {
  permissionAudienceSchema,
  permissionEntrySchema,
  permissionGroupSchema,
  permissionKeySchema,
  permissionSchema,
} from '@/entities/permission/permission.schema.js'
export type {
  PermissionAudience,
  AudienceAccess,
  PermissionGroup,
  PermissionKey,
  PermissionListQuery,
  PermissionNamespace,
  PermissionEntry,
} from '@/entities/permission/permission.types.js'
