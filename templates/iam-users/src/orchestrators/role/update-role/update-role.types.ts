import type { ReaderOf } from '@turystack/nestjs-context'

import type { Actor } from '@/support/iam.authority.js'

import type { PermissionKey } from '@/entities/permission/index.js'
// turystack:if content_inputs
import type { Role, RoleTexts } from '@/entities/role/index.js'
// turystack:else
import type { Role } from '@/entities/role/index.js'
// turystack:end

export type UpdateRoleOrchestratorInput = Pick<Role, 'role_id'> & {
  actor: Actor
// turystack:if !content_inputs
  description?: Role['description']
  name?: Role['name']
// turystack:end
  permissions?: readonly PermissionKey[]
// turystack:if content_inputs
  texts?: RoleTexts
// turystack:end
}

export type UpdateRoleOrchestratorOptions = {
  reader: ReaderOf<'operator' | 'person' | 'system'>
}
