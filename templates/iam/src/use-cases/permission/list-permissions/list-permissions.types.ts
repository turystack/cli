import type { IamPermissionReader } from '@/database.readers.js'
import type {
  PermissionAudience,
  PermissionListQuery,
} from '@/entities/permission/index.js'

export type ListPermissionsInput = {
  audiences: readonly PermissionAudience[]
  query: PermissionListQuery
}

export type ListPermissionsOptions = {
  reader: IamPermissionReader
}
