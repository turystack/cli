import type { z } from 'zod'

import type { List, Pagination, Search, Sort } from '@turystack/query-dsl'

import type { SHIPPED_ROLE_KEYS } from '@/entities/role/role.constants.js'
// turystack:if content_inputs
import type { roleAudienceSchema, roleTextsSchema } from '@/entities/role/role.schema.js'
// turystack:else
import type { roleAudienceSchema } from '@/entities/role/role.schema.js'
// turystack:end

export type RoleAudience = z.infer<typeof roleAudienceSchema>

export type RoleListQuery = {
  audience?: List<RoleAudience>
  pagination: Pagination
  search?: Search<'name'>
// turystack:if !localized_content
  search_key?: List<ShippedRoleKey>
// turystack:end
  sort: Sort<'created_at' | 'name'>
}

// turystack:if content_inputs
// A role's name and description as the person wrote them in each language.
export type RoleTexts = z.infer<typeof roleTextsSchema>

// turystack:end
export type ShippedRoleKey = (typeof SHIPPED_ROLE_KEYS)[number]

// A role's grants as a read loads them: each with its permission's key.
export type RoleGrants = readonly {
  permission: {
    key: string
  } | null
}[]

// What a role editor's read loads beside a role: what it grants, and whether anyone holds it.
export type RoleRelations = {
  invitations: readonly {
    status: string
  }[]
  role_permissions: RoleGrants
  user_roles: readonly unknown[]
}
