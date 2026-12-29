// turystack:file-if company
import type { z } from 'zod'

import type { List, Pagination, Search, Sort } from '@turystack/query-dsl'

import type {
  organizationKindSchema,
  organizationStatusSchema,
// turystack:if workspaces
  organizationWorkspaceModeSchema,
// turystack:end
} from '@/entities/organization/organization.schema.js'

export type OrganizationKind = z.infer<typeof organizationKindSchema>

export type OrganizationStatus = z.infer<typeof organizationStatusSchema>
// turystack:if workspaces

export type OrganizationWorkspaceMode = z.infer<typeof organizationWorkspaceModeSchema>
// turystack:end

// How a person pages the organizations they belong to.
export type OwnOrganizationListQuery = {
  pagination: Pagination
  search?: Search<'name' | 'slug'>
  sort: Sort<'created_at' | 'name'>
}

export type OrganizationListQuery = {
  kind?: List<OrganizationKind>
  pagination: Pagination
  search?: Search<'name' | 'slug'>
  sort: Sort<'created_at' | 'name' | 'status'>
  status?: List<OrganizationStatus>
}
