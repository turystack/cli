import type { z } from 'zod'

import {
  type AccessOrganizationProfile,
  type AccessProfile,
  effectiveRoleOf,
} from '@turystack/nestjs-access'
// turystack:if workspaces
import type { ReaderOf } from '@turystack/nestjs-context'
// turystack:end

import { iamExceptions } from '@/support/iam.exceptions.js'

import { Permission, type PermissionKey } from '@/entities/permission/index.js'
// turystack:if company_invite_only
import { FOUNDER_PERMISSION_KEYS } from '@/entities/role/index.js'
// turystack:end
import type { sessionProfileIdsSchema } from '@/entities/session/index.js'
import type { User } from '@/entities/user/index.js'

/** Who acts on a request: the person, and the catalogue keys their role holds where they act. */
export type Actor = {
  permissions: readonly PermissionKey[]
  user_id: User['user_id']
}

/** The authenticated profile a route receives: the access guard parsed its ids with `sessionProfileIdsSchema`, a malformed one is a 401. */
export type RequestProfile = AccessProfile<
  z.output<typeof sessionProfileIdsSchema>
>

/** The profile of a route declared `@ACL(key, { requireOrganization: true })`: it always acts for an organization. */
export type OrganizationRequestProfile =
  AccessOrganizationProfile<RequestProfile>

/** What a route declared with `requireOrganization` or `organizationWide` answers to a session that does not reach it. */
export function organizationRequiredError(): Error {
  return new iamExceptions.outOfScope()
}

/**
 * The actor a request's profile names: the person, with the keys of their
// turystack:if workspaces
 * role where they act, the workspace's in a workspace — the ones the catalogue ships, so a
 * key removed from the code and still in the table grants nothing.
// turystack:else
 * role in the organization — the ones the catalogue ships, so a key removed from the code and still in the table grants nothing.
// turystack:end
 */
export function actorOf(profile: RequestProfile): Actor {
  const held = effectiveRoleOf(profile)?.permission_ids ?? []

  return {
    permissions: held.filter(Permission.isKey),
    user_id: profile.user_id,
  }
}

// turystack:if company_invite_only
/**
 * The actor of the platform over the invitations of a customer: an operator
 * holds no key of the console, so what bounds them is the permission of the
 * route, and they reach as far as who founds an organization.
 */
export function founderActorOf(profile: RequestProfile): Actor {
  return {
    permissions: FOUNDER_PERMISSION_KEYS,
    user_id: profile.user_id,
  }
}

// turystack:end
// turystack:if workspaces
/**
 * The team's reader past the workspace the session acts in, for an act on the
 * organization as a whole: what it counts, revokes or removes is in every
 * workspace. A list of a workspace's rows keeps the reader it was given.
 */
export function acrossWorkspaces(reader: ReaderOf<'team'>): ReaderOf<'team'> {
  return {
    kind: 'team',
    organization_id: reader.organization_id,
  }
}
// turystack:end
