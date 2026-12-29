import type { z } from 'zod'

import type { AccessProfile } from '@turystack/nestjs-access'

import { Permission, type PermissionKey } from '@/entities/permission/index.js'
import type { sessionProfileIdsSchema } from '@/entities/session/index.js'
import type { User } from '@/entities/user/index.js'

/** Who acts on a request: the person, and the catalogue keys their role holds. */
export type Actor = {
  permissions: readonly PermissionKey[]
  user_id: User['user_id']
}

/** The authenticated profile a route receives: the access guard parsed its ids with `sessionProfileIdsSchema`, a malformed one is a 401. */
export type RequestProfile = AccessProfile<
  z.output<typeof sessionProfileIdsSchema>
>

/**
 * The actor a request's profile names: the person, with the keys of their
 * role — the ones the catalogue ships, so a key removed from the code and still in the table grants nothing.
 */
export function actorOf(profile: RequestProfile): Actor {
  return {
    permissions: (profile.permission_ids ?? []).filter(Permission.isKey),
    user_id: profile.user_id,
  }
}
