import type { IamUserRoleReader } from '@/database.readers.js'
import type { UserListQuery } from '@/entities/user/index.js'

export type ListUsersInput = {
  query: UserListQuery
}

export type ListUsersOptions = {
  reader: IamUserRoleReader
}
