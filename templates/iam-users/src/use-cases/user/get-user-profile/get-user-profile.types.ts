import type { IamUserRoleReader } from '@/database.readers.js'
import type { RoleAudience } from '@/entities/role/index.js'
import type { User } from '@/entities/user/index.js'

export type GetUserProfileInput = {
  // The application asking: which of the person's roles it shows.
  audience: RoleAudience
  user_id: User['user_id']
}

export type GetUserProfileOptions = {
  reader: IamUserRoleReader
}
