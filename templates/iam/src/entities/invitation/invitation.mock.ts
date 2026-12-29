import type { z } from 'zod'

import { Invitation } from '@/entities/invitation/invitation.entity.js'
import type { invitationSchema } from '@/entities/invitation/invitation.schema.js'
// turystack:if !invite_to_email
import { mockPhoneOf } from '@/entities/user/index.js'
// turystack:end

// The contact of an invitation, for the person a case names by address.
export function mockInvitedContact(email: string) {
  return {
// turystack:if invite_to_email
    email,
// turystack:else
    phone: mockPhoneOf(email),
// turystack:end
  }
}

export function mockInvitation(
  overrides: Partial<z.infer<typeof invitationSchema>> = {},
): Invitation {
  return new Invitation({
    accepted_at: null,
    created_at: new Date('2026-09-01T14:20:02.000Z'),
// turystack:if invite_to_email
    email: 'bia@acme.test',
// turystack:end
// turystack:if invite_proof && invite_to_email
    email_proof_hash: Invitation.hashToken('the-email-proof'),
// turystack:end
    expires_at: new Date('2100-01-01T00:00:00.000Z'),
    invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
    organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
// turystack:if invite_to_phone && !invite_to_email
    phone: '+5511998877660',
// turystack:end
// turystack:if invite_to_phone && invite_to_email
    phone: null,
// turystack:end
// turystack:if invite_proof && invite_to_phone && !invite_to_email
    phone_proof_hash: Invitation.hashToken('the-phone-proof'),
// turystack:end
// turystack:if invite_proof && invite_to_phone && invite_to_email
    phone_proof_hash: null,
// turystack:end
    revoked_at: null,
    role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    status: 'pending',
    token_hash: Invitation.hashToken('the-token'),
    user_id: null,
// turystack:if workspaces
    workspace_id: null,
// turystack:end
    updated_at: new Date('2026-09-01T14:20:02.000Z'),
    ...overrides,
  })
}
