import type { z } from 'zod'

import { Entity, EntityOf, verdicts } from '@turystack/entity'
import { unique } from '@turystack/utils'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  ALWAYS_GRANTED_KEYS,
  AUDIENCE_ACCESS,
  PERMISSIONS,
} from '@/entities/permission/permission.constants.js'
import type {
  AudienceAccess,
  PermissionKey,
} from '@/entities/permission/permission.types.js'
import {
  PLATFORM_PERMISSION_KEYS,
  ROLE_KEY_LENGTH,
  SHIPPED_ROLE_KEYS,
} from '@/entities/role/role.constants.js'
import { roleSchema } from '@/entities/role/role.schema.js'
import type {
  RoleAudience,
  RoleGrants,
  RoleRelations,
} from '@/entities/role/role.types.js'

type Row = z.infer<typeof roleSchema>

const NOT_SERVED_TO_CUSTOMERS = new Set([
  'auth',
  'backoffice',
])

@Entity('iam.role')
export class Role extends EntityOf(roleSchema) {
  edit(changes: Partial<Pick<Row, 'description' | 'name'>>): void {
    if (changes.description !== undefined) {
      this.description = changes.description
    }

    if (changes.name !== undefined) {
      this.name = changes.name
    }
  }

  isPlatform(): boolean {
    return this.audience === 'platform'
  }

  // A role the product ships: written by the seed, the same in every installation, never changed by anyone.
  isShipped(): boolean {
    return SHIPPED_ROLE_KEYS.some((key) => key === this.key)
  }

  // Only the team is invited and moved between roles; a customer's role is not handed out.
  checkIfAssignable(): void {
    const platform = this.isPlatform()

    if (!platform) {
      throw new iamExceptions.outOfScope()
    }
  }

  checkIfCanUpdate(within: boolean): void {
    const shipped = this.isShipped()

    if (shipped) {
      throw new iamExceptions.roleNotEditable()
    }

    if (!within) {
      throw new iamExceptions.roleAboveYours()
    }
  }

  checkIfCanDelete(used: boolean, within: boolean): void {
    this.checkIfCanUpdate(within)

    if (used) {
      throw new iamExceptions.roleInUse()
    }
  }

  can(inUse: boolean, within: boolean) {
    return verdicts({
      delete: () => this.checkIfCanDelete(inUse, within),
      update: () => this.checkIfCanUpdate(within),
    })
  }

  // A role held by someone, or offered by a pending invitation; a shipped one is never in use.
  isInUse(relations: Pick<RoleRelations, 'invitations' | 'user_roles'>): boolean {
    const held = relations.user_roles.length > 0
    const offered = relations.invitations.some(
      (invitation) => invitation.status === 'pending',
    )

    const shipped = this.isShipped()

    return !shipped && (held || offered)
  }

  describe(relations: RoleRelations, actor: Actor) {
    const keys = Role.keysOf(relations.role_permissions)
    const inUse = this.isInUse(relations)

    return {
      audience: this.audience,
      can: this.can(inUse, Role.isWithin(keys, actor)),
      description: this.description,
      key: this.key,
      name: this.name,
      permissions: [
        ...keys,
      ].sort(),
      role_id: this.role_id,
    }
  }

  static keyOf(name: string): string {
    const key = name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gu, '-')
      .replace(/^-+|-+$/gu, '')
      .slice(0, ROLE_KEY_LENGTH)
      .replace(/-+$/u, '')

    return key === '' ? 'role' : key
  }

  static keysOf(grants: RoleGrants): string[] {
    return grants.flatMap((grant) =>
      grant.permission
        ? [
            grant.permission.key,
          ]
        : [],
    )
  }

  // The same grants, in any order.
  static sameKeys(left: readonly string[], right: readonly string[]): boolean {
    const held = new Set(left)

    const same = right.every((key) => held.has(key))

    return left.length === right.length && same
  }

  // Nobody hands out, writes or takes away a role granting a key they lack.
  static isWithin(keys: readonly string[], actor: Actor): boolean {
    const held = new Set<string>(actor.permissions)

    return keys.every((key) => held.has(key))
  }

  static checkIfWithin(keys: readonly string[], actor: Actor): void {
    const within = Role.isWithin(keys, actor)

    if (!within) {
      throw new iamExceptions.roleAboveYours()
    }
  }

  // A role the team writes grants only what the backoffice serves: no customer audience's key.
  static checkIfGrantable(keys: readonly string[]): void {
    const platform = new Set<string>(PLATFORM_PERMISSION_KEYS)

    for (const key of keys) {
      const granted = platform.has(key)

      if (!granted) {
        throw new iamExceptions.permissionNotGrantable()
      }
    }
  }

  // What is the person's own whatever their role: their profile and their sessions.
  static isOwnAccountKey(key: string): boolean {
    return ALWAYS_GRANTED_KEYS.has(key)
  }

  static ownAccountKeys(audience: RoleAudience): PermissionKey[] {
    return PERMISSIONS.filter((permission) => {
      const serves =
        audience === 'platform'
          ? permission.audience === 'backoffice'
          : !NOT_SERVED_TO_CUSTOMERS.has(permission.audience)
      const ownAccount = Role.isOwnAccountKey(permission.key)

      return serves && ownAccount
    }).map(({ key }) => key)
  }

  // The apps a role of each audience opens: worked out when a profile is read, never granted, stored or listed.
  static accessKeys(audience: RoleAudience): string[] {
    const audiences: AudienceAccess[] = Object.values(AUDIENCE_ACCESS)
    const platformRole = audience === 'platform'

    return audiences.flatMap((served) => {
      const opened =
        !('public' in served) && (served.operator ?? false) === platformRole

      return opened
        ? [
            served.access,
          ]
        : []
    })
  }

  // What a role the team writes is granted: the keys asked, and the account keys every one holds.
  static grantedKeys<TKey extends string>(
    keys: readonly TKey[],
  ): (TKey | PermissionKey)[] {
    return unique([
        ...keys,
        ...Role.ownAccountKeys('platform'),
      ])
  }
}
