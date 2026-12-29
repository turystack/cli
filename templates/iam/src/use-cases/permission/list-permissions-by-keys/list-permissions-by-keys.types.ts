import type { IamPermissionReader } from '@/database.readers.js'
import type { Permission } from '@/entities/permission/index.js'

export type ListPermissionsByKeysInput = {
  keys: readonly Permission['key'][]
}

export type ListPermissionsByKeysOptions = {
  reader: IamPermissionReader
}
