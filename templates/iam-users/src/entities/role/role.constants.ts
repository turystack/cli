import type { RepositoryWith } from '@turystack/nestjs-database'

import { PERMISSIONS } from '@/entities/permission/permission.constants.js'

// The shipped role a person holds from the moment they have an account.
export const CUSTOMER_ROLE_KEY = 'customer'

// The shipped role that runs the platform: its holders cannot all leave.
export const OPERATOR_ROLE_KEY = 'operator'

// The longest key a role's name gives.
export const ROLE_KEY_LENGTH = 40

// turystack:if localized_content
// The roles the product ships, by key.
// turystack:else
// The roles the product ships, by key: a client says their words, and finds them, in its reader's language.
// turystack:end
export const SHIPPED_ROLE_KEYS = [
  CUSTOMER_ROLE_KEY,
  OPERATOR_ROLE_KEY,
] as const

// The keys a role of the platform may grant: the backoffice audience's.
export const PLATFORM_PERMISSION_KEYS = PERMISSIONS.filter(
  (permission) => permission.audience === 'backoffice',
).map((permission) => permission.key)

// What a role's read loads beside it: whether anyone holds or is offered it, and what it grants.
export const ROLE_RELATIONS = {
  invitations: {
    columns: {
      status: true,
    },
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
  user_roles: {
    columns: {
      user_role_id: true,
    },
    limit: 1,
  },
} as const satisfies RepositoryWith<'iam_role'>
