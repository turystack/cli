// turystack:file-if company_invite_only
import type { ReaderOf } from '@turystack/nestjs-context'

import type { Invitation } from '@/entities/invitation/index.js'

export type VerifyNoPendingInvitationInput = Pick<Invitation, 'organization_id'> & {
  except_invitation_id?: Invitation['invitation_id']
}

export type VerifyNoPendingInvitationOptions = {
  reader: ReaderOf<'operator' | 'system'>
}
