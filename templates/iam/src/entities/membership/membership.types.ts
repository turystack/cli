// turystack:file-if company
import type { z } from 'zod'

import type { Ids, List, Pagination, Search, Sort } from '@turystack/query-dsl'

import type {
// turystack:if workspaces
  membershipSchema,
// turystack:end
  membershipStatusSchema,
} from '@/entities/membership/membership.schema.js'
import type { roleSchema } from '@/entities/role/role.schema.js'
import type { userSchema } from '@/entities/user/user.schema.js'
// turystack:if workspaces
import type { workspaceSchema } from '@/entities/workspace/workspace.schema.js'
// turystack:end

// turystack:if workspaces
type Row = z.infer<typeof membershipSchema>
// turystack:end

export type MembershipStatus = z.infer<typeof membershipStatusSchema>

export type MembershipListQuery = {
  pagination: Pagination
  role_id?: Ids<'rol'>
// turystack:if email_required
  search?: Search<'email' | 'name'>
// turystack:else
  search?: Search<'name' | 'phone'>
// turystack:end
  sort: Sort<'created_at' | 'status'>
  status?: List<MembershipStatus>
}

// What deciding on a membership reads of its role: whether it is the owner, and what it grants.
export type HeldRole = Pick<
  z.infer<typeof roleSchema>,
  'key' | 'organization_id'
> & {
  role_permissions: readonly {
    permission: {
      key: string
    } | null
  }[]
}

// How many people answer for the organization, its owners or the platform's operators, and whether this membership is one.
export type Ownership = {
  holds_operator: boolean
  holds_owner: boolean
  owners: number
}

// A member as `MEMBER_RELATIONS` loads it.
export type MemberRelations = {
  organization: {
    memberships: readonly {
      role: Pick<HeldRole, 'key' | 'organization_id'> | null
      status: MembershipStatus
// turystack:if workspaces
      workspace_id: Row['workspace_id']
// turystack:end
    }[]
  } | null
  role:
    | (HeldRole &
        Pick<z.infer<typeof roleSchema>, 'name' | 'role_id'>)
    | null
// turystack:if email_required
  user: Pick<z.infer<typeof userSchema>, 'email' | 'name' | 'user_id'> | null
// turystack:else
  user: Pick<z.infer<typeof userSchema>, 'name' | 'phone' | 'user_id'> | null
// turystack:end
// turystack:if workspaces
  workspace: Pick<
    z.infer<typeof workspaceSchema>,
    'name' | 'workspace_id'
  > | null
// turystack:end
}

// How a person's memberships are paged, across organizations.
export type UserMembershipListQuery = Pick<
  MembershipListQuery,
  'pagination' | 'sort'
>
