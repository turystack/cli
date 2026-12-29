// turystack:file-if company_invite_only
import type { ReaderOf } from '@turystack/nestjs-context'

import type { Actor } from '@/support/iam.authority.js'

import type { Invitation } from '@/entities/invitation/index.js'

// turystack:if invite_to_email && !invite_to_phone
export type InviteFirstOwnerOrchestratorInput = Pick<
  Invitation,
  'email' | 'organization_id'
> & {
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
export type InviteFirstOwnerOrchestratorInput = Pick<
  Invitation,
  'organization_id' | 'phone'
> & {
// turystack:end
// turystack:if invite_to_email && invite_to_phone
export type InviteFirstOwnerOrchestratorInput = Pick<
  Invitation,
  'organization_id'
> & {
  email?: NonNullable<Invitation['email']>
  phone?: NonNullable<Invitation['phone']>
// turystack:end
  actor: Actor
}

export type InviteFirstOwnerOrchestratorOptions = {
  reader: ReaderOf<'operator' | 'system'>
}
