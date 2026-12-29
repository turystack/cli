// turystack:if sign_in_password
import type { z } from 'zod'

// turystack:end
// turystack:if sign_in_password
import type { PasswordSchema } from '@turystack/fields'
// turystack:end
import type { List, Pagination, Search, Sort } from '@turystack/query-dsl'

import type { RoleAudience } from '@/entities/role/role.types.js'
// turystack:if email
import type { User } from '@/entities/user/user.entity.js'
// turystack:end

// turystack:if sign_in_password
export type Password = z.output<ReturnType<typeof PasswordSchema>>

// turystack:end
export type UserListQuery = {
  audience?: List<RoleAudience>
// turystack:if email
  email_verified?: ReturnType<User['isEmailVerified']>
// turystack:end
  pagination: Pagination
// turystack:if email_required
  search?: Search<'email' | 'name'>
  sort: Sort<'created_at' | 'email' | 'last_signed_in_at' | 'name'>
// turystack:else
  search?: Search<'name' | 'phone'>
  sort: Sort<'created_at' | 'last_signed_in_at' | 'name' | 'phone'>
// turystack:end
}
