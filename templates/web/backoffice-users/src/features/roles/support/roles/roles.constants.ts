import type { RoleAudience } from '@/~sdk/types/role-audience'

// The catalogue read whole, for the form that groups its keys.
export const PERMISSION_CATALOGUE_PAGE = {
  limit: 200,
}

export const NEW_ROLE = 'new'

export const EDIT_ROLE = 'edit'

// The app whose keys a role grants: the people's own for a customer, the backoffice for the team.
export const PERMISSION_AUDIENCE_OF = {
  customer: 'customer',
  platform: 'backoffice',
} as const satisfies Record<RoleAudience, string>
