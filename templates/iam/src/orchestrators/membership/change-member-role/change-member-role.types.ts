// turystack:file-if company
import type { ReaderOf } from '@turystack/nestjs-context'

import type { Actor } from '@/support/iam.authority.js'

import type { Membership } from '@/entities/membership/index.js'

export type ChangeMemberRoleOrchestratorInput = Pick<
  Membership,
  'membership_id' | 'organization_id' | 'role_id'
> & {
  actor: Actor
}

export type ChangeMemberRoleOrchestratorOptions = {
  reader: ReaderOf<'operator' | 'person' | 'system' | 'team'>
}
