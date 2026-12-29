import type { ReaderOf } from '@turystack/nestjs-context'

import type { Actor } from '@/support/iam.authority.js'

import type { Organization } from '@/entities/organization/index.js'
import type { PermissionKey } from '@/entities/permission/index.js'
// turystack:if content_inputs
import type { Role, RoleTexts } from '@/entities/role/index.js'
// turystack:else
import type { Role } from '@/entities/role/index.js'
// turystack:end

// turystack:if content_inputs
type CreateRoleOrchestratorFields = {
// turystack:else
type CreateRoleOrchestratorFields = Pick<Role, 'name'> & {
// turystack:end
  actor: Actor
// turystack:if !content_inputs
  description?: Role['description']
// turystack:end
  permissions: readonly PermissionKey[]
// turystack:if content_inputs
  texts: RoleTexts
// turystack:end
}

export type CreateOrganizationRoleOrchestratorInput =
  CreateRoleOrchestratorFields & {
    kind?: undefined
    organization_id: Organization['organization_id']
  }

export type CreatePlatformScopedRoleOrchestratorInput =
  CreateRoleOrchestratorFields & {
    kind: Role['kind']
    // The customer an exclusive role belongs to; the other kinds name none.
    organization_id?: Organization['organization_id'] | null
  }

export type CreateRoleOrchestratorInput =
  | CreateOrganizationRoleOrchestratorInput
  | CreatePlatformScopedRoleOrchestratorInput

export type CreateRoleOrchestratorOptions = {
  reader: ReaderOf<'operator' | 'person' | 'system' | 'team'>
}
