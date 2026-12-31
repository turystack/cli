import type { z } from 'zod'

import { Entity, EntityOf, verdicts } from '@turystack/entity'
import { AccessForbiddenException } from '@turystack/nestjs-access'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import { membershipSchema } from '@/entities/membership/membership.schema.js'
import type {
  HeldRole,
  MemberRelations,
  Ownership,
} from '@/entities/membership/membership.types.js'
import type { OrganizationKind } from '@/entities/organization/organization.types.js'
import {
  ADMIN_ROLE_KEY,
  OPERATOR_ROLE_KEY,
  OWNER_ROLE_KEY,
} from '@/entities/role/role.constants.js'
import { Role } from '@/entities/role/role.entity.js'

type Row = z.infer<typeof membershipSchema>

@Entity('iam.membership')
export class Membership extends EntityOf(membershipSchema) {
  isActive(): boolean {
    return this.status === 'active'
  }

  checkIfActive(): void {
    const active = this.isActive()

    if (!active) {
      throw new iamExceptions.membershipSuspended()
    }
  }

  // Their own membership is always within reach: a person may leave or step down.
  isWithinReach(role: HeldRole | null, actor: Actor): boolean {
    if (this.user_id === actor.user_id) {
      return true
    }

    return Role.isWithin(Role.keysOf(role?.role_permissions ?? []), actor)
  }

  isLastOwner(ownership: Ownership): boolean {
    const active = this.isActive()
    const holdsOrganization = ownership.holds_owner || ownership.holds_operator

    return (
      holdsOrganization &&
      active &&
      ownership.owners <= 1
    )
  }

  checkIfCanRemove(ownership: Ownership, within: boolean): void {
    if (!within) {
      throw new iamExceptions.roleAboveYours()
    }

    this.checkIfNotLastOwner(ownership)
  }

  checkIfNotLastOwner(ownership: Ownership): void {
    const lastOwner = this.isLastOwner(ownership)

    if (lastOwner && ownership.holds_operator) {
      throw new iamExceptions.lastOperator()
    }

    if (lastOwner) {
      throw new iamExceptions.lastOwner()
    }
  }

  checkIfCanChangeRole(
    ownership: Ownership,
    within: boolean,
    keepsOwner = false,
  ): void {
    if (!within) {
      throw new iamExceptions.roleAboveYours()
    }

    if (!keepsOwner) {
      this.checkIfNotLastOwner(ownership)
    }
  }

  changeRole(roleId: Row['role_id']): void {
    this.role_id = roleId
  }

  can(ownership: Ownership, within: boolean) {
    return verdicts({
      change_role: () => this.checkIfCanChangeRole(ownership, within),
      delete: () => this.checkIfCanRemove(ownership, within),
    })
  }

  ownershipOf(relations: Pick<MemberRelations, 'organization' | 'role'>): Ownership {
    return {
      holds_operator: Membership.holdsOperator(relations.role),
      holds_owner: Membership.holdsOwner(relations.role),
      owners: Membership.ownersOf(relations.organization?.memberships ?? []),
    }
  }

  describe(relations: MemberRelations, actor: Actor) {
    const ownership = this.ownershipOf(relations)
    const within = this.isWithinReach(relations.role, actor)

    return {
      can: this.can(ownership, within),
      created_at: this.created_at,
      membership_id: this.membership_id,
      role: {
        key: relations.role?.key ?? '',
        name: relations.role?.name ?? '',
        role_id: this.role_id,
      },
      status: this.status,
      user: {
// turystack:if email_required
        email: relations.user?.email ?? '',
// turystack:end
        name: relations.user?.name ?? '',
// turystack:if !email_required
        phone: relations.user?.phone ?? '',
// turystack:end
        user_id: this.user_id,
      },
    }
  }

  static holdsOwner(role: Pick<HeldRole, 'key' | 'organization_id'> | null): boolean {
    return role?.key === OWNER_ROLE_KEY && role.organization_id === null
  }

  static holdsOperator(
    role: Pick<HeldRole, 'key' | 'organization_id'> | null,
  ): boolean {
    return role?.key === OPERATOR_ROLE_KEY && role.organization_id === null
  }

  // The role an organization is never left without: a customer's owner, the platform's operator.
  static holdsOrganization(
    role: Pick<HeldRole, 'key' | 'organization_id'> | null,
  ): boolean {
    const owner = Membership.holdsOwner(role)
    const operator = Membership.holdsOperator(role)

    return owner || operator
  }

  // Who answers for the organization: its owners, and the admins that run it short of owning it.
  static holdsAdministration(
    role: Pick<HeldRole, 'key' | 'organization_id'> | null,
  ): boolean {
    const owner = Membership.holdsOwner(role)
    const admin = role?.key === ADMIN_ROLE_KEY && role.organization_id === null

    return owner || admin
  }

  static ownersOf(
    memberships: readonly {
      role: Pick<HeldRole, 'key' | 'organization_id'> | null
      status: Row['status']
    }[],
  ): number {
    return memberships.filter((held) => {
      const owner = Membership.holdsOrganization(held.role)

      return held.status === 'active' && owner
    }).length
  }

  // The memberships in the organizations the client serves.
  static scopesOf<
    TMembership extends Membership & {
      organization: {
        kind: OrganizationKind
        status: string
      } | null
    },
  >(memberships: readonly TMembership[], kind: OrganizationKind): TMembership[] {
    return memberships.filter((held) => {
      const organization = held.organization
      const active = held.isActive()

      return (
        active && organization?.kind === kind && organization.status === 'active'
      )
    })
  }

  static checkIfAdmits(
    scopes: readonly unknown[],
    kind: OrganizationKind | null,
  ): void {
    if (kind !== null && scopes.length === 0) {
      throw new AccessForbiddenException()
    }
  }
}
