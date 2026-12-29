import type { PlatformUserListItem } from '@/~sdk/types/platform-user-list-item'
import type { PeopleSearch } from '@/features/platform/support/platform/platform.types'

export type UserRow = PlatformUserListItem

export type UserTableProps = {
  onSearchChange: (search: PeopleSearch) => void
  onView: (user: UserRow) => void
  search: PeopleSearch
}
