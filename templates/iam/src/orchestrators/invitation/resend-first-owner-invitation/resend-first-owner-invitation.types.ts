// turystack:file-if company_invite_only
import type { ReaderOf } from '@turystack/nestjs-context'

import type { Actor } from '@/support/iam.authority.js'

import type { Invitation } from '@/entities/invitation/index.js'

export type ResendFirstOwnerInvitationOrchestratorInput = Pick<
  Invitation,
  'invitation_id' | 'organization_id'
> & {
  actor: Actor
}

export type ResendFirstOwnerInvitationOrchestratorOptions = {
  reader: ReaderOf<'operator' | 'system'>
}
