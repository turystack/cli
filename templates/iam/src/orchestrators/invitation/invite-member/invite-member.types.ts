import type { ReaderOf } from '@turystack/nestjs-context'

import type { Actor } from '@/support/iam.authority.js'

import type { Invitation } from '@/entities/invitation/index.js'

// turystack:if invite_to_email && !invite_to_phone
export type InviteMemberOrchestratorInput = Pick<
  Invitation,
  'email' | 'organization_id' | 'role_id'
> & {
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
export type InviteMemberOrchestratorInput = Pick<
  Invitation,
  'organization_id' | 'phone' | 'role_id'
> & {
// turystack:end
// turystack:if invite_to_email && invite_to_phone
export type InviteMemberOrchestratorInput = Pick<
  Invitation,
  'organization_id' | 'role_id'
> & {
  email?: NonNullable<Invitation['email']>
  phone?: NonNullable<Invitation['phone']>
// turystack:end
  actor: Actor
// turystack:if invite_workspace_choice
  workspace_id?: Invitation['workspace_id']
// turystack:end
}

export type InviteMemberOrchestratorOptions = {
  reader: ReaderOf<'operator' | 'person' | 'system' | 'team'>
}
