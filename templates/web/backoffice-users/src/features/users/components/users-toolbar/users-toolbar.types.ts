import type { ListSearch } from '__SCOPE__/web-ui'

export type UsersToolbarProps = {
  onSearchChange: (search: ListSearch) => void
  search: ListSearch
}
