import { listToQuery } from '@turystack/query-dsl'

// The invitations still waiting, as the list's query spells them.
export const PENDING_INVITATIONS = listToQuery({
  operator: 'in',
  values: [
    'pending',
  ],
})

// The catalogue read whole, for the form that groups its keys.
export const PERMISSION_CATALOGUE_PAGE = {
  limit: 200,
}

// turystack:if company_invite_only
// The invitations tab of an organization: `?tab=invitations`.
export const INVITATIONS_TAB = 'invitations'

// turystack:end
// The members tab of an organization: `?tab=members`.
export const MEMBERS_TAB = 'members'

// The organizations tab of a person: `?tab=organizations`.
export const MEMBERSHIPS_TAB = 'organizations'

// The tab a detail page opens on.
export const OVERVIEW_TAB = 'overview'

// The invitations tab of the team: `?tab=pending`.
export const PENDING_TAB = 'pending'

// The roles tab of the team and of the customers: `?tab=roles`.
export const ROLES_TAB = 'roles'

// The page of a person, by the people they are among.
export const USER_PAGE_OF = {
  customer: '/customers/$userId',
  platform: '/team/$userId',
} as const

// The tab the customers open on: their people.
export const USERS_TAB = 'users'
