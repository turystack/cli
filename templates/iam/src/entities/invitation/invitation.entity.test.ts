// turystack:if workspaces
import type { PrefixedId } from '@turystack/fields'
// turystack:end
import { describe, expect, it } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  INVITATION_TIME_TO_LIVE_DAYS,
  Invitation,
  type InvitationRelations,
  mockInvitation,
} from '@/entities/invitation/index.js'

const NOW = new Date('2026-09-07T09:41:00.000Z')

// turystack:if workspaces
const WORKSPACE_ID: PrefixedId<'wks'> = 'wks_00UTbSSHa02u9JdR1lZSjsKO'
// turystack:end

const RELATIONS: InvitationRelations = {
  role: {
    key: 'member',
    name: 'Member',
  },
// turystack:if workspaces
  workspace: null,
// turystack:end
}

function lapsed() {
  return mockInvitation({
    expires_at: NOW,
  })
}

describe('Invitation', () => {
  describe('statusAt', () => {
    it('reads a pending invitation past its deadline as expired', () => {
      expect(mockInvitation().statusAt(NOW)).toBe('pending')
      expect(lapsed().statusAt(NOW)).toBe('expired')
    })

    it('keeps a closed invitation’s status whatever its deadline', () => {
      expect(
        mockInvitation({
          expires_at: NOW,
          status: 'accepted',
        }).statusAt(NOW),
      ).toBe('accepted')
    })
  })

  describe('isClosed', () => {
    it('is closed once accepted or revoked, and open while pending or expired', () => {
      expect(
        mockInvitation({
          status: 'accepted',
        }).isClosed(),
      ).toBe(true)
      expect(
        mockInvitation({
          status: 'revoked',
        }).isClosed(),
      ).toBe(true)
      expect(mockInvitation().isClosed()).toBe(false)
      expect(
        mockInvitation({
          status: 'expired',
        }).isClosed(),
      ).toBe(false)
    })
  })

  describe('guards', () => {
    it('resends an open invitation, a lapsed one included, and refuses a closed one', () => {
      expect(() => lapsed().checkIfCanResend(true, true)).not.toThrow()
      expect(() =>
        mockInvitation({
          status: 'revoked',
        }).checkIfCanResend(true, true),
      ).toThrow(iamExceptions.invitationClosed)
    })

    it('refuses to resend a role removed since, or above the person’s own', () => {
      expect(() => mockInvitation().checkIfCanResend(false, true)).toThrow(
        iamExceptions.roleUnavailable,
      )
      expect(() => mockInvitation().checkIfCanResend(true, false)).toThrow(
        iamExceptions.roleAboveYours,
      )
    })

    it('renews a lapsed invitation only while no other one waits for the address', () => {
      const expired = mockInvitation({
        status: 'expired',
      })

      expect(() => expired.checkIfCanRenew(false)).not.toThrow()
      expect(() => expired.checkIfCanRenew(true)).toThrow(
        iamExceptions.invitationPending,
      )
      expect(() => mockInvitation().checkIfCanRenew(true)).not.toThrow()
    })

    it('revokes only a pending invitation still in time', () => {
      expect(() => mockInvitation().checkIfCanRevoke(NOW)).not.toThrow()
      expect(() => lapsed().checkIfCanRevoke(NOW)).toThrow(
        iamExceptions.invitationClosed,
      )
    })

    it('is acceptable only while pending and in time', () => {
      expect(() => mockInvitation().checkIfAcceptable(NOW)).not.toThrow()
      expect(() => lapsed().checkIfAcceptable(NOW)).toThrow(
        iamExceptions.invitationNotAcceptable,
      )
      expect(() =>
        mockInvitation({
          status: 'accepted',
        }).checkIfAcceptable(NOW),
      ).toThrow(iamExceptions.invitationNotAcceptable)
    })

    it('refuses to invite someone who is already a member', () => {
      expect(() => Invitation.checkIfCanInvite(false)).not.toThrow()
      expect(() => Invitation.checkIfCanInvite(true)).toThrow(
        iamExceptions.alreadyMember,
      )
    })
  })

  describe('can', () => {
    it('allows resending and revoking a pending invitation', () => {
      expect(mockInvitation().can(NOW, true, true)).toEqual({
        resend: {
          allowed: true,
          reason: null,
        },
        revoke: {
          allowed: true,
          reason: null,
        },
      })
    })

    it('allows resending a lapsed invitation but not revoking it', () => {
      expect(lapsed().can(NOW, true, true)).toEqual({
        resend: {
          allowed: true,
          reason: null,
        },
        revoke: {
          allowed: false,
          reason: 'iam.invitation_closed',
        },
      })
    })
  })

  describe('describe', () => {
    it('shows the invitation with the status at now, its role and verdicts', () => {
      const invitation = lapsed()

      expect(invitation.describe(RELATIONS, NOW, true)).toEqual({
        can: invitation.can(NOW, true, true),
        created_at: invitation.created_at,
// turystack:if invite_to_email
        email: 'bia@acme.test',
// turystack:end
        expires_at: NOW,
        invitation_id: invitation.invitation_id,
// turystack:if invite_to_phone
        phone: invitation.phone,
// turystack:end
        role: {
          key: 'member',
          name: 'Member',
          role_id: invitation.role_id,
        },
        status: 'expired',
// turystack:if workspaces
        workspace: null,
// turystack:end
      })
    })

// turystack:if workspaces
    it('shows the workspace a scoped invitation offers', () => {
      expect(
        mockInvitation({
          workspace_id: WORKSPACE_ID,
        }).describe(
          {
            ...RELATIONS,
            workspace: {
              name: 'Operações',
              workspace_id: WORKSPACE_ID,
            },
          },
          NOW,
          true,
        ).workspace,
      ).toEqual({
        name: 'Operações',
        workspace_id: WORKSPACE_ID,
      })
    })
// turystack:end

    it('no longer offers to resend once the role was removed', () => {
      const shown = mockInvitation().describe(
        {
          ...RELATIONS,
          role: {
            deleted_at: NOW,
            key: 'member',
            name: 'Member',
          },
        },
        NOW,
        true,
      )

      expect(shown.can.resend).toEqual({
        allowed: false,
        reason: 'iam.role_unavailable',
      })
    })

    it('falls back to empty role names when the role was not loaded', () => {
      expect(
        mockInvitation().describe(
          {
            role: null,
// turystack:if workspaces
            workspace: null,
// turystack:end
          },
          NOW,
          true,
        ).role,
      ).toMatchObject({
        key: '',
        name: '',
      })
    })
  })

  describe('tokens', () => {
    it('generates a long, url-safe token that differs every time', () => {
      const token = Invitation.generateToken()

      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/u)
      expect(Invitation.generateToken()).not.toBe(token)
    })

    it('hashes a token the same way every time, without holding it', () => {
      const hashed = Invitation.hashToken('the-token')

      expect(hashed).toMatch(/^[0-9a-f]{64}$/u)
      expect(Invitation.hashToken('the-token')).toBe(hashed)
      expect(Invitation.hashToken('another-token')).not.toBe(hashed)
    })

    it(`expires an invitation ${INVITATION_TIME_TO_LIVE_DAYS} days after it is sent`, () => {
      expect(Invitation.expiryFrom(NOW)).toEqual(
        new Date('2026-09-14T09:41:00.000Z'),
      )
    })
  })

// turystack:if invite_proof
  describe('the contact a link proves', () => {
    it('is the one it was delivered to', () => {
      expect(mockInvitation().contactProvedBy('__PROVED_TOKEN__')).toBe(
        '__INVITED_VALUE__',
      )
      expect(mockInvitation().provedContactOf('__PROVED_TOKEN__')).toBe(
        '__INVITED_VALUE__',
      )
    })

// turystack:if invite_to_email && invite_to_phone
    it('is the number, on the link that arrived by WhatsApp', () => {
      expect(
        mockInvitation({
          phone: '+5511998877660',
          phone_proof_hash: Invitation.hashToken('the-phone-proof'),
        }).contactProvedBy('the-token.the-phone-proof'),
      ).toBe('+5511998877660')
    })

// turystack:end
    it('is none on a bare link, or on a proof that is not its own', () => {
      expect(mockInvitation().contactProvedBy('the-token')).toBeNull()
      expect(
        mockInvitation().contactProvedBy('the-token.another-proof'),
      ).toBeNull()
// turystack:if invite_link
      expect(() => mockInvitation().provedContactOf('the-token')).toThrow(
        iamExceptions.invitationContactUnproved,
      )
// turystack:else
      expect(() => mockInvitation().provedContactOf('the-token')).toThrow(
        iamExceptions.invitationNotAcceptable,
      )
// turystack:end
    })

    it('leaves the offer found by the same token, proved or not', () => {
      expect(Invitation.hashToken('the-token.a-proof')).toBe(
        Invitation.hashToken('the-token'),
      )
      expect(Invitation.provedToken('the-token.old', 'new')).toBe(
        'the-token.new',
      )
    })
  })

// turystack:end
// turystack:if invite_link
  describe('contactToProve', () => {
    it('is where the code of a copied link goes', () => {
      expect(mockInvitation().contactToProve()).toBe('__INVITED_VALUE__')
    })
// turystack:if invite_to_email && invite_to_phone

    it('is the number where there is no address, and never nothing', () => {
      expect(
        mockInvitation({
          email: null,
          phone: '+5511998877660',
        }).contactToProve(),
      ).toBe('+5511998877660')
      expect(() =>
        mockInvitation({
          email: null,
        }).contactToProve(),
      ).toThrow(iamExceptions.invitationNotAcceptable)
    })
// turystack:end
  })

// turystack:end
  describe('linkOf', () => {
    it('opens the invitation on the auth application with the token', () => {
      expect(Invitation.linkOf('http://auth.acme.test', 'abc_123')).toBe(
        'http://auth.acme.test/invitation?token=abc_123',
      )
    })

    it('keeps the path the auth application is served under, slash or not', () => {
      expect(Invitation.linkOf('https://acme.test/auth', 'abc')).toBe(
        'https://acme.test/auth/invitation?token=abc',
      )
      expect(Invitation.linkOf('https://acme.test/auth/', 'abc')).toBe(
        'https://acme.test/auth/invitation?token=abc',
      )
    })

    it('encodes a token that is not url-safe', () => {
      expect(Invitation.linkOf('http://auth.acme.test', 'a+b/c=')).toBe(
        'http://auth.acme.test/invitation?token=a%2Bb%2Fc%3D',
      )
    })
  })
})
