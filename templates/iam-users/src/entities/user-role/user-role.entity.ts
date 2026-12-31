import type { z } from 'zod'

import { Entity, EntityOf, verdicts } from '@turystack/entity'
import { AccessForbiddenException } from '@turystack/nestjs-access'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import { OPERATOR_ROLE_KEY } from '@/entities/role/role.constants.js'
import { Role } from '@/entities/role/role.entity.js'
import type { RoleAudience } from '@/entities/role/role.types.js'
import { userRoleSchema } from '@/entities/user-role/user-role.schema.js'
import type {
  HeldRole,
  MemberRelations,
} from '@/entities/user-role/user-role.types.js'

type Row = z.infer<typeof userRoleSchema>

@Entity('iam.user_role')
export class UserRole extends EntityOf(userRoleSchema) {
  // Their own place is always within reach: a person may leave or step down.
  isWithinReach(role: HeldRole | null, actor: Actor): boolean {
    if (this.user_id === actor.user_id) {
      return true
    }

    return Role.isWithin(Role.keysOf(role?.role_permissions ?? []), actor)
  }

  checkIfCanRemove(role: HeldRole | null, within: boolean): void {
    if (!within) {
      throw new iamExceptions.roleAboveYours()
    }

    const lastOperator = UserRole.isLastOperator(role)

    if (lastOperator) {
      throw new iamExceptions.lastOperator()
    }
  }

  checkIfCanChangeRole(
    role: HeldRole | null,
    within: boolean,
    keepsOperator = false,
  ): void {
    if (!within) {
      throw new iamExceptions.roleAboveYours()
    }

    const lastOperator = UserRole.isLastOperator(role)

    if (!keepsOperator && lastOperator) {
      throw new iamExceptions.lastOperator()
    }
  }

  changeRole(roleId: Row['role_id']): void {
    this.role_id = roleId
  }

  can(role: HeldRole | null, within: boolean) {
    return verdicts({
      change_role: () => this.checkIfCanChangeRole(role, within),
      delete: () => this.checkIfCanRemove(role, within),
    })
  }

  describe(relations: MemberRelations, actor: Actor) {
    const within = this.isWithinReach(relations.role, actor)

    return {
      can: this.can(relations.role, within),
      created_at: this.created_at,
      role: {
        key: relations.role?.key ?? '',
        name: relations.role?.name ?? '',
        role_id: this.role_id,
      },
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
      user_role_id: this.user_role_id,
    }
  }

  static isOperator(role: Pick<HeldRole, 'key'> | null): boolean {
    return role?.key === OPERATOR_ROLE_KEY
  }

  // With nobody left on the operator role, no one could give it back.
  static isLastOperator(role: HeldRole | null): boolean {
    const operator = UserRole.isOperator(role)
    const holders = role?.user_roles.length ?? 0

    return operator && holders <= 1
  }

  // The team comes by invitation; a customer's role comes with their first sign-in.
  static checkIfJoinable(audience: RoleAudience | null): void {
    if (audience === 'platform') {
      throw new AccessForbiddenException()
    }
  }
// turystack:if open_sign_up

  static checkIfSignUpOpen(audience: RoleAudience | null): void {
    const open = audience === 'customer'

    if (!open) {
      throw new iamExceptions.signUpClosed()
    }
  }
// turystack:end
}
