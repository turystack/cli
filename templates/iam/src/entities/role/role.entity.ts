import type { z } from 'zod'

import { Entity, EntityOf, verdicts } from '@turystack/entity'
import { unique } from '@turystack/utils'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import type { Organization } from '@/entities/organization/organization.entity.js'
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
  OWNER_ROLE_KEY,
  PLATFORM_PERMISSION_KEYS,
  SHIPPED_ROLE_KEYS,
} from '@/entities/role/role.constants.js'
import { roleSchema } from '@/entities/role/role.schema.js'
import type {
  RoleGrants,
  RoleKind,
  RoleRelations,
  RoleScope,
} from '@/entities/role/role.types.js'

type Row = z.infer<typeof roleSchema>

const NOT_SERVED_BY_ORGANIZATIONS = new Set([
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

  isEnvironment(): boolean {
    return this.organization_id === null
  }

  isPlatform(): boolean {
    return this.kind === 'platform'
  }

  // A role the product ships: written by the seed, the same in every installation, never changed by anyone.
  isShipped(): boolean {
    const shipped = SHIPPED_ROLE_KEYS.some((key) => key === this.key)

    return this.organization_id === null && shipped
  }

  isOwner(): boolean {
    const environment = this.isEnvironment()

    return environment && this.key === OWNER_ROLE_KEY
  }

  belongsTo(organizationId: string): boolean {
    const environment = this.isEnvironment()

    return environment || this.organization_id === organizationId
  }

  // The platform's team holds only the roles of the platform, and a customer never one of them.
  checkIfAvailableTo(
    organizationId: string,
    scope: RoleScope = 'organization',
  ): void {
    const belongs = this.belongsTo(organizationId)
    const platformRole = this.isPlatform()
    const platformTeam = scope === 'platform'

    if (!belongs || platformRole !== platformTeam) {
      throw new iamExceptions.outOfScope()
    }
  }

  // An organization edits only its own roles; the platform's operators every role but a shipped one.
  checkIfEditable(scope: RoleScope = 'organization'): void {
    const editable =
      scope === 'platform' ? !this.isShipped() : this.kind === 'organization'

    if (!editable) {
      throw new iamExceptions.roleNotEditable()
    }
  }

  checkIfCanUpdate(within: boolean, scope: RoleScope = 'organization'): void {
    this.checkIfEditable(scope)

    if (!within) {
      throw new iamExceptions.roleAboveYours()
    }
  }

  checkIfCanDelete(
    used: boolean,
    within: boolean,
    scope: RoleScope = 'organization',
  ): void {
    this.checkIfCanUpdate(within, scope)

    if (used) {
      throw new iamExceptions.roleInUse()
    }
  }

  can(inUse: boolean, within: boolean, scope: RoleScope = 'organization') {
    return verdicts({
      delete: () => this.checkIfCanDelete(inUse, within, scope),
      update: () => this.checkIfCanUpdate(within, scope),
    })
  }

  // A role held by someone, or offered by a pending invitation; a shipped one is never in use.
  isInUse(relations: Pick<RoleRelations, 'invitations' | 'memberships'>): boolean {
    const held = relations.memberships.length > 0
    const offered = relations.invitations.some(
      (invitation) => invitation.status === 'pending',
    )

    const shipped = this.isShipped()

    return !shipped && (held || offered)
  }

  // Nobody writes a role granting a key they lack; the platform's operators run their customers' roles without holding the customers' keys.
  isWithinReachOf(
    keys: readonly string[],
    actor: Actor,
    scope: RoleScope = 'organization',
  ): boolean {
    const platformRole = this.isPlatform()
    const customerRole = scope === 'platform' && !platformRole
    const within = Role.isWithin(keys, actor)

    return customerRole || within
  }

  describe(
    relations: RoleRelations,
    actor: Actor,
    scope: RoleScope = 'organization',
  ) {
    const keys = Role.keysOf(relations.role_permissions)
    const inUse = this.isInUse(relations)

    return {
      can: this.can(inUse, this.isWithinReachOf(keys, actor, scope), scope),
      description: this.description,
      key: this.key,
      kind: this.kind,
      name: this.name,
      organization:
        this.kind === 'organization' ? (relations.organization ?? null) : null,
      permissions: [
        ...keys,
      ].sort(),
      role_id: this.role_id,
    }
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

  static checkIfGrantable(keys: readonly string[]): void {
    const known = new Map(
      PERMISSIONS.map((entry) => [
        entry.key as string,
        entry.audience,
      ]),
    )

    for (const key of keys) {
      const audience = known.get(key)

      if (audience === 'backoffice') {
        throw new iamExceptions.backofficeRoleOutsidePlatform()
      }

      if (audience !== 'console') {
        throw new iamExceptions.permissionNotGrantable()
      }
    }
  }

  // A team role belongs to the platform, a standard one to no organization, an exclusive one to a customer.
  static checkIfOwnableBy(
    kind: RoleKind,
    organization: Pick<Organization, 'kind'> | null,
  ): void {
    const owner = organization?.kind ?? null
    const expected =
      kind === 'platform' ? 'platform' : kind === 'organization' ? 'customer' : null

    if (owner !== expected) {
      throw new iamExceptions.roleOrganizationRequired()
    }
  }

  // What a role of each kind may grant: the backoffice's keys for the platform, the console's for its customers.
  static checkIfGrantableTo(kind: RoleKind, keys: readonly string[]): void {
    if (kind === 'platform') {
      Role.checkIfPlatformGrantable(keys)

      return
    }

    Role.checkIfGrantable(keys)
  }

  // A role of the platform grants only what the platform serves: no customer audience's key.
  static checkIfPlatformGrantable(keys: readonly string[]): void {
    const platform = new Set<string>(PLATFORM_PERMISSION_KEYS)

    for (const key of keys) {
      const granted = platform.has(key)

      if (!granted) {
        throw new iamExceptions.permissionNotGrantable()
      }
    }
  }

  // What is the person's own whatever their role: their profile, their sessions, their organizations.
  static isOwnAccountKey(key: string): boolean {
    return ALWAYS_GRANTED_KEYS.has(key)
  }

  static ownAccountKeys(kind: RoleKind): PermissionKey[] {
    return PERMISSIONS.filter(({ audience, key }) => {
      const serves =
        kind === 'platform'
          ? audience === 'backoffice'
          : !NOT_SERVED_BY_ORGANIZATIONS.has(audience)
      const ownAccount = Role.isOwnAccountKey(key)

      return serves && ownAccount
    }).map(({ key }) => key)
  }

  // The apps a role of each kind opens: worked out when a profile is read, never granted, stored or listed.
  static accessKeys(kind: RoleKind): string[] {
    const audiences: AudienceAccess[] = Object.values(AUDIENCE_ACCESS)
    const platformRole = kind === 'platform'

    return audiences.flatMap((audience) => {
      const opened =
        !('public' in audience) && (audience.operator ?? false) === platformRole

      return opened
        ? [
            audience.access,
          ]
        : []
    })
  }

  // What a role is granted: the keys asked, and the account keys every role of its kind holds.
  static grantedKeys<TKey extends string>(
    keys: readonly TKey[],
    kind: RoleKind = 'organization',
  ): (TKey | PermissionKey)[] {
    return unique([
        ...keys,
        ...Role.ownAccountKeys(kind),
      ])
  }
}
