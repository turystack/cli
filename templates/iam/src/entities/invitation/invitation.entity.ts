import { createHash, randomBytes } from 'node:crypto'

import { Entity, EntityOf, verdicts } from '@turystack/entity'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  INVITATION_PATH,
  INVITATION_TIME_TO_LIVE_DAYS,
} from '@/entities/invitation/invitation.constants.js'
import { invitationSchema } from '@/entities/invitation/invitation.schema.js'
import { Role } from '@/entities/role/role.entity.js'
import type { RoleGrants } from '@/entities/role/index.js'
import type {
  InvitationRelations,
  InvitationStatus,
  OfferedRole,
} from '@/entities/invitation/invitation.types.js'

@Entity('iam.invitation')
export class Invitation extends EntityOf(invitationSchema) {
  statusAt(now: Date): InvitationStatus {
    const deadline = this.expires_at.getTime()
    const instant = now.getTime()
    const lapsed = this.status === 'pending' && deadline <= instant

    return lapsed ? 'expired' : this.status
  }

  isClosed(): boolean {
    return this.status === 'accepted' || this.status === 'revoked'
  }

  // Nobody offers again a role removed since, or one granting a key they lack.
  checkIfCanResend(offered: boolean, within: boolean): void {
    const closed = this.isClosed()

    if (closed) {
      throw new iamExceptions.invitationClosed()
    }

    if (!offered) {
      throw new iamExceptions.roleUnavailable()
    }

    if (!within) {
      throw new iamExceptions.roleAboveYours()
    }
  }

  checkIfCanRenew(anotherPending: boolean): void {
    const lapsed = this.status !== 'pending'

    if (lapsed && anotherPending) {
      throw new iamExceptions.invitationPending()
    }
  }

  checkIfCanRevoke(now: Date): void {
    const status = this.statusAt(now)

    if (status !== 'pending') {
      throw new iamExceptions.invitationClosed()
    }
  }

  checkIfAcceptable(now: Date): void {
    const status = this.statusAt(now)

    if (status !== 'pending') {
      throw new iamExceptions.invitationNotAcceptable()
    }
  }

  can(now: Date, offered: boolean, within: boolean) {
    return verdicts({
      resend: () => this.checkIfCanResend(offered, within),
      revoke: () => this.checkIfCanRevoke(now),
    })
  }

  describe(relations: InvitationRelations, now: Date, within: boolean) {
    const offered = Invitation.stillOffers(relations.role)

    return {
      can: this.can(now, offered, within),
      created_at: this.created_at,
// turystack:if invite_to_email
      email: this.email,
// turystack:end
      expires_at: this.expires_at,
      invitation_id: this.invitation_id,
// turystack:if invite_to_phone
      phone: this.phone,
// turystack:end
      role: {
        key: relations.role?.key ?? '',
        name: relations.role?.name ?? '',
        role_id: this.role_id,
      },
      status: this.statusAt(now),
// turystack:if workspaces
      workspace: relations.workspace
        ? {
            name: relations.workspace.name,
            workspace_id: relations.workspace.workspace_id,
          }
        : null,
// turystack:end
    }
  }

// turystack:if invite_proof
  // A link proves only the contact it was delivered to; a copied one proves none.
  contactProvedBy(token: string): string | null {
    const [, proof] = token.split('.')

    if (proof === undefined) {
      return null
    }

    const proofHash = Invitation.hashToken(proof)
// turystack:if invite_to_email && invite_to_phone
    const provesPhone = proofHash === this.phone_proof_hash

    if (provesPhone) {
      return this.phone
    }

    return proofHash === this.email_proof_hash ? this.email : null
// turystack:end
// turystack:if invite_to_email && !invite_to_phone

    return proofHash === this.email_proof_hash ? this.email : null
// turystack:end
// turystack:if invite_to_phone && !invite_to_email

    return proofHash === this.phone_proof_hash ? this.phone : null
// turystack:end
  }

  provedContactOf(token: string): string {
    const contact = this.contactProvedBy(token)

    if (contact === null) {
// turystack:if invite_link
      throw new iamExceptions.invitationContactUnproved()
// turystack:else
      throw new iamExceptions.invitationNotAcceptable()
// turystack:end
    }

    return contact
  }

// turystack:end
// turystack:if invite_link
  // Where the code of who opens a copied link goes.
// turystack:if invite_to_email && invite_to_phone
  contactToProve(): string {
    const contact = this.email ?? this.phone

    if (contact === null) {
      throw new iamExceptions.invitationNotAcceptable()
    }

    return contact
  }
// turystack:end
// turystack:if invite_to_email && !invite_to_phone
  contactToProve(): string {
    return this.email
  }
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
  contactToProve(): string {
    return this.phone
  }
// turystack:end

// turystack:end
  static stillOffers(role: OfferedRole | null): boolean {
    return role !== null && !role.deleted_at
  }

  static isWithinReach(
    role: {
      role_permissions: RoleGrants
    } | null,
    actor: Actor,
  ): boolean {
    return Role.isWithin(Role.keysOf(role?.role_permissions ?? []), actor)
  }

  static checkIfCanInvite(alreadyMember: boolean): void {
    if (alreadyMember) {
      throw new iamExceptions.alreadyMember()
    }
  }

  static generateToken(): string {
    return randomBytes(32).toString('base64url')
  }

// turystack:if invite_proof
  // The offer's own part alone: what comes after the dot proves a contact.
  static hashToken(token: string): string {
    const secret = token.replace(/\..*$/u, '')

    return createHash('sha256').update(secret).digest('hex')
  }

  static provedToken(token: string, proof: string): string {
    const secret = token.replace(/\..*$/u, '')

    return `${secret}.${proof}`
  }
// turystack:else
  static hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex')
  }
// turystack:end

  static expiryFrom(now: Date): Date {
    return new Date(now.getTime() + INVITATION_TIME_TO_LIVE_DAYS * 86_400_000)
  }

  // The link opens the offer on the auth application, beside its sign-in.
  static linkOf(authAppUrl: string, token: string): string {
    const endsWithSlash = authAppUrl.endsWith('/')
    const base = endsWithSlash ? authAppUrl : `${authAppUrl}/`
    const url = new URL(INVITATION_PATH, base)

    url.searchParams.set('token', token)

    return url.toString()
  }
}
