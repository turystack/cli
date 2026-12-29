// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type { OrganizationKind } from '@/entities/organization/index.js'
import type { User } from '@/entities/user/index.js'

export type GetSignInScopeInput = {
  organization_kind: OrganizationKind | null
  user_id: User['user_id']
}

export type GetSignInScopeOptions = {
  reader: IamMembershipReader
}
