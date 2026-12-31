import type { z } from 'zod'

import type { Pagination, Search, Sort } from '@turystack/query-dsl'

import type { PERMISSION } from '@/entities/permission/permission.constants.js'

import type {
  permissionAudienceSchema,
  permissionEntrySchema,
  permissionGroupSchema,
  permissionKeySchema,
} from '@/entities/permission/permission.schema.js'

export type PermissionAudience = z.infer<typeof permissionAudienceSchema>

export type PermissionKey = z.infer<typeof permissionKeySchema>

export type PermissionGroup = z.infer<typeof permissionGroupSchema>

export type PermissionEntry = Omit<
  z.infer<typeof permissionEntrySchema>,
  'is_always_granted'
>

export type PermissionNamespace = keyof typeof PERMISSION

export type AudienceAccess =
  | {
      access: `${PermissionNamespace}:app.access`
      clients: readonly string[]
      operator?: true
      permissions: PermissionNamespace
    }
  | {
      public: true
    }

export type PermissionListQuery = {
  pagination: Pagination
  search?: Search<'description' | 'key'>
  sort: Sort<'key'>
}
