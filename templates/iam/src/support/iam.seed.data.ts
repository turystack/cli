import type { RoleSeed } from '@/support/iam.seed.types.js'

import { PERMISSION, PERMISSIONS } from '@/entities/permission/index.js'
import {
  ADMIN_ROLE_KEY,
  MEMBER_ROLE_KEY,
  OPERATOR_ROLE_KEY,
  OWNER_ROLE_KEY,
  PLATFORM_PERMISSION_KEYS,
  Role,
} from '@/entities/role/index.js'

const CONSOLE_KEYS = PERMISSIONS.filter(
  (permission) => permission.audience === 'console',
).map((permission) => permission.key)

// The roles the product ships, written by the seed.
export const SHIPPED_ROLE_SEEDS: readonly RoleSeed[] = [
  {
// turystack:if localized_content
    description: __OWNER_DESCRIPTION_TEXTS__,
// turystack:else
    description: 'Full access to the organization, including its members.',
// turystack:end
    key: OWNER_ROLE_KEY,
    kind: 'environment',
// turystack:if localized_content
    name: __OWNER_NAME_TEXTS__,
// turystack:else
    name: 'Owner',
// turystack:end
    permissions: [
      ...CONSOLE_KEYS,
    ],
  },
  {
// turystack:if localized_content
    description: __ADMIN_DESCRIPTION_TEXTS__,
// turystack:else
    description:
      'Everything an owner can do except changing or deleting the organization.',
// turystack:end
    key: ADMIN_ROLE_KEY,
    kind: 'environment',
// turystack:if localized_content
    name: __ADMIN_NAME_TEXTS__,
// turystack:else
    name: 'Admin',
// turystack:end
    permissions: CONSOLE_KEYS.filter(
      (key) =>
        key !== PERMISSION.console.organization.update &&
        key !== PERMISSION.console.organization.delete,
    ),
  },
  {
// turystack:if localized_content
    description: __MEMBER_DESCRIPTION_TEXTS__,
// turystack:else
    description:
// turystack:if workspaces
      'Reads the organization and its workspaces, and keeps their own account.',
// turystack:else
      'Reads the organization, and keeps their own account.',
// turystack:end
// turystack:end
    key: MEMBER_ROLE_KEY,
    kind: 'environment',
// turystack:if localized_content
    name: __MEMBER_NAME_TEXTS__,
// turystack:else
    name: 'Member',
// turystack:end
// turystack:if audit
    // What each person did, and from where, is not every member's to read.
// turystack:end
    permissions: CONSOLE_KEYS.filter((key) => {
// turystack:if audit
      if (key === PERMISSION.console.audit.read) {
        return false
      }

// turystack:end
      const readsOnly = key.endsWith('.read')
      const ownAccount = Role.isOwnAccountKey(key)

      return readsOnly || ownAccount
    }),
  },
  {
// turystack:if localized_content
    description: __OPERATOR_DESCRIPTION_TEXTS__,
// turystack:else
    description: 'Operates the platform, across every organization.',
// turystack:end
    key: OPERATOR_ROLE_KEY,
    kind: 'platform',
// turystack:if localized_content
    name: __OPERATOR_NAME_TEXTS__,
// turystack:else
    name: 'Operator',
// turystack:end
    permissions: PLATFORM_PERMISSION_KEYS,
  },
]
