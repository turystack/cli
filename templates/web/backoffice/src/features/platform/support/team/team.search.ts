import type { ListSearch } from '__SCOPE__/web-ui'

import {
  PENDING_TAB,
  ROLES_TAB,
} from '@/features/platform/support/platform/platform.constants'
import type { PeopleSearch } from '@/features/platform/support/platform/platform.types'

// The tab of the team's page: its people, the invitations still pending, or its roles.
export type TeamTab = typeof PENDING_TAB | typeof ROLES_TAB | undefined

// The address of the team's page: the list of the tab on screen, and what is open over it.
export type TeamSearch = ListSearch &
  Pick<PeopleSearch, 'mode' | 'role'> & {
    invitation?: string
    member?: string
    tab?: TeamTab
  }

// What the lists of people and invitations read of the address.
export function membersSearchOf(
  search: TeamSearch,
): ListSearch & { tab?: typeof PENDING_TAB } {
  const { mode, role, tab, ...rest } = search

  return {
    ...rest,
    tab: tab === PENDING_TAB ? PENDING_TAB : undefined,
  }
}

// What the list of roles reads of the address.
export function rolesSearchOf(search: TeamSearch): PeopleSearch {
  const { invitation, member, tab, ...rest } = search

  return {
    ...rest,
    tab: tab === ROLES_TAB ? ROLES_TAB : undefined,
  }
}
