import type { z } from 'zod'

import type { Ids, List, Pagination, Search, Sort } from '@turystack/query-dsl'

import type { Organization } from '@/entities/organization/organization.entity.js'
import type { SHIPPED_ROLE_KEYS } from '@/entities/role/role.constants.js'
// turystack:if content_inputs
import type { roleKindSchema, roleTextsSchema } from '@/entities/role/role.schema.js'
// turystack:else
import type { roleKindSchema } from '@/entities/role/role.schema.js'
// turystack:end

export type RoleKind = z.infer<typeof roleKindSchema>

// Who runs a role: an organization its own (the console), or the platform's operators every role (the backoffice).
export type RoleScope = 'organization' | 'platform'

export type RoleListQuery = {
  kind?: List<RoleKind>
  organization_id?: Ids<'org'>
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
  // Read where an exclusive role is shown with the customer it belongs to.
  organization?: Pick<Organization, 'name' | 'organization_id'> | null
  memberships: readonly unknown[]
  role_permissions: RoleGrants
}
