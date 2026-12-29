import type { ReaderOf } from '@turystack/nestjs-context'

import type { Actor } from '@/support/iam.authority.js'

import type { Invitation } from '@/entities/invitation/index.js'

// turystack:if invite_to_email && !invite_to_phone
export type InviteMemberOrchestratorInput = Pick<Invitation, 'email' | 'role_id'> & {
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
export type InviteMemberOrchestratorInput = Pick<Invitation, 'phone' | 'role_id'> & {
// turystack:end
// turystack:if invite_to_email && invite_to_phone
export type InviteMemberOrchestratorInput = Pick<Invitation, 'role_id'> & {
  email?: NonNullable<Invitation['email']>
  phone?: NonNullable<Invitation['phone']>
// turystack:end
  actor: Actor
}

export type InviteMemberOrchestratorOptions = {
  reader: ReaderOf<'operator' | 'person' | 'system'>
}
