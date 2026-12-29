import type { RepositoryWith } from '@turystack/nestjs-database'

import { PERMISSIONS } from '@/entities/permission/permission.constants.js'

// The shipped role that owns an organization: its holders cannot all leave.
export const OWNER_ROLE_KEY = 'owner'

// The role the person who founds an organization holds there.
export const FOUNDER_ROLE_KEY = OWNER_ROLE_KEY

// The shipped role that runs an organization short of owning it.
export const ADMIN_ROLE_KEY = 'admin'

// The shipped role that reads an organization and keeps a profile.
export const MEMBER_ROLE_KEY = 'member'

// The shipped role an operator of the platform holds there.
export const OPERATOR_ROLE_KEY = 'operator'

// turystack:if localized_content
// The roles the product ships, by key.
// turystack:else
// The roles the product ships, by key: a client says their words, and finds them, in its reader's language.
// turystack:end
export const SHIPPED_ROLE_KEYS = [
  OWNER_ROLE_KEY,
  ADMIN_ROLE_KEY,
  MEMBER_ROLE_KEY,
  OPERATOR_ROLE_KEY,
] as const

// The keys a role of the platform may grant: the backoffice audience's.
export const PLATFORM_PERMISSION_KEYS = PERMISSIONS.filter(
  (permission) => permission.audience === 'backoffice',
).map((permission) => permission.key)

// turystack:if company_invite_only
// The keys the role of who founds an organization grants: every one of the console's.
export const FOUNDER_PERMISSION_KEYS = PERMISSIONS.filter(
  (permission) => permission.audience === 'console',
).map((permission) => permission.key)

// turystack:end
// What a role's read loads beside it: whether anyone holds or is offered it, and what it grants.
export const ROLE_RELATIONS = {
  invitations: {
    columns: {
      status: true,
    },
  },
  memberships: {
    columns: {
      membership_id: true,
    },
    limit: 1,
  },
  role_permissions: {
    with: {
      permission: {
        columns: {
          key: true,
        },
      },
    },
  },
} as const satisfies RepositoryWith<'iam_role'>
