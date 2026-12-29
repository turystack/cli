import type { ReaderOf } from '@turystack/nestjs-context'

import type { Actor } from '@/support/iam.authority.js'
import type { Invitation } from '@/entities/invitation/index.js'

export type ResendInvitationOrchestratorInput = Pick<
  Invitation,
  'invitation_id' | 'organization_id'
> & {
  actor: Actor
}

export type ResendInvitationOrchestratorOptions = {
  reader: ReaderOf<'operator' | 'person' | 'system' | 'team'>
}
