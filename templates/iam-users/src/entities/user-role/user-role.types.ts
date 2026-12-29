import type { z } from 'zod'

import type { Ids, Pagination, Search, Sort } from '@turystack/query-dsl'

import type { RoleGrants } from '@/entities/role/role.types.js'
import type { roleSchema } from '@/entities/role/role.schema.js'
import type { userSchema } from '@/entities/user/user.schema.js'

export type MemberListQuery = {
  pagination: Pagination
  role_id?: Ids<'rol'>
// turystack:if email_required
  search?: Search<'email' | 'name'>
// turystack:else
  search?: Search<'name' | 'phone'>
// turystack:end
  sort: Sort<'created_at'>
}

// What deciding on a member reads of their role: which it is, what it grants, and who else holds it.
export type HeldRole = Pick<z.infer<typeof roleSchema>, 'key'> & {
  role_permissions: RoleGrants
  user_roles: readonly unknown[]
}

// A member as `MEMBER_RELATIONS` loads it.
export type MemberRelations = {
  role:
    | (HeldRole & Pick<z.infer<typeof roleSchema>, 'name' | 'role_id'>)
    | null
// turystack:if email_required
  user: Pick<z.infer<typeof userSchema>, 'email' | 'name' | 'user_id'> | null
// turystack:else
  user: Pick<z.infer<typeof userSchema>, 'name' | 'phone' | 'user_id'> | null
// turystack:end
}
