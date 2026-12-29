import type { MEMBERSHIPS_TAB, ROLES_TAB } from './platform.constants'
import type { ListSearch } from '__SCOPE__/web-ui'
import type { PlatformRole } from '@/~sdk/types/platform-role'

export type UserTab = typeof MEMBERSHIPS_TAB | undefined

// The address of a person: the tab on screen, and the page of their organizations.
export type UserSearch = ListSearch & {
  tab?: UserTab
}

// The people of the customers: their users, or their roles.
export type PeopleTab = typeof ROLES_TAB | undefined

// Which people a page holds: the platform's own team, or its customers'.
export type PeopleKind = 'customer' | 'platform'

// The address of the customers' page: the list of the tab on screen, and the role open over it.
export type PeopleSearch = ListSearch & {
  mode?: 'edit'
  role?: PlatformRole['role_id']
  tab?: PeopleTab
}
