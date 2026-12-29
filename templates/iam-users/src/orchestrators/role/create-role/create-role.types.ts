import type { ReaderOf } from '@turystack/nestjs-context'

import type { Actor } from '@/support/iam.authority.js'

import type { PermissionKey } from '@/entities/permission/index.js'
// turystack:if content_inputs
import type { RoleTexts } from '@/entities/role/index.js'
// turystack:else
import type { Role } from '@/entities/role/index.js'
// turystack:end

// turystack:if content_inputs
export type CreateRoleOrchestratorInput = {
// turystack:else
export type CreateRoleOrchestratorInput = Pick<Role, 'name'> & {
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

export type CreateRoleOrchestratorOptions = {
  reader: ReaderOf<'operator' | 'person' | 'system'>
}
