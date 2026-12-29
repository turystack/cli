import type { IamMembershipReader } from '@/database.readers.js'
import type { Organization } from '@/entities/organization/index.js'
// turystack:if workspaces
import type { Session } from '@/entities/session/index.js'
// turystack:end
import type { User } from '@/entities/user/index.js'

export type GetUserProfileInput = {
  organization_id: Organization['organization_id'] | null
// turystack:if workspaces
  session_id?: Session['session_id']
// turystack:end
  user_id: User['user_id']
}

export type GetUserProfileOptions = {
  reader: IamMembershipReader
}
