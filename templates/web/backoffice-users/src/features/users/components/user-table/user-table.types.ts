import type { ListSearch } from '__SCOPE__/web-ui'
import type { PlatformUserListItem } from '@/~sdk/types/platform-user-list-item'

export type UserRow = PlatformUserListItem

export type UserTableProps = {
  onSearchChange: (search: ListSearch) => void
  onView: (user: UserRow) => void
  search: ListSearch
}
