import type { RoleSeed } from '@/support/iam.seed.types.js'

import {
  CUSTOMER_ROLE_KEY,
  OPERATOR_ROLE_KEY,
  PLATFORM_PERMISSION_KEYS,
} from '@/entities/role/index.js'
import { PERMISSIONS } from '@/entities/permission/index.js'

// The roles the product ships, written by the seed.
export const SHIPPED_ROLE_SEEDS: readonly RoleSeed[] = [
  {
    audience: 'customer',
// turystack:if localized_content
    description: __CUSTOMER_DESCRIPTION_TEXTS__,
// turystack:else
    description: 'What a person can do from the moment they have an account.',
// turystack:end
    key: CUSTOMER_ROLE_KEY,
// turystack:if localized_content
    name: __CUSTOMER_NAME_TEXTS__,
// turystack:else
    name: 'Customer',
// turystack:end
    permissions: PERMISSIONS.filter(
      (permission) => permission.audience === 'customer',
    ).map((permission) => permission.key),
  },
  {
    audience: 'platform',
// turystack:if localized_content
    description: __OPERATOR_DESCRIPTION_TEXTS__,
// turystack:else
    description: 'Operates the platform, across every customer.',
// turystack:end
    key: OPERATOR_ROLE_KEY,
// turystack:if localized_content
    name: __OPERATOR_NAME_TEXTS__,
// turystack:else
    name: 'Operator',
// turystack:end
    permissions: PLATFORM_PERMISSION_KEYS,
  },
]
