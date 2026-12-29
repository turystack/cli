import type { PeopleKind } from '@/features/platform/support/platform/platform.types'

export const NEW_ROLE = 'new'

export const EDIT_ROLE = 'edit'

// The kinds of role each people page holds: the team's own, or the customers' standard and exclusive ones.
export const ROLE_KINDS_OF = {
  customer: [
    'environment',
    'organization',
  ],
  platform: [
    'platform',
  ],
} as const satisfies Record<PeopleKind, readonly string[]>

// The audience whose keys a role of each page grants: the backoffice for the team, the console for the customers.
export const PERMISSION_AUDIENCE_OF = {
  customer: 'console',
  platform: 'backoffice',
} as const satisfies Record<PeopleKind, string>

// The audience whose keys a role of each kind grants.
export const PERMISSION_AUDIENCE_OF_KIND = {
  environment: 'console',
  organization: 'console',
  platform: 'backoffice',
} as const
