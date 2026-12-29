import type { ReaderOf } from '@turystack/nestjs-context'

import type { Actor } from '@/support/iam.authority.js'

import type { UserRole } from '@/entities/user-role/index.js'

export type RemoveMemberOrchestratorInput = Pick<UserRole, 'user_role_id'> & {
  actor: Actor
}

export type RemoveMemberOrchestratorOptions = {
  reader: ReaderOf<'operator' | 'person' | 'system'>
}
