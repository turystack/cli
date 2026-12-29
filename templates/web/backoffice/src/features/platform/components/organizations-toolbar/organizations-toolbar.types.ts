import type { ListSearch } from '__SCOPE__/web-ui'

export type OrganizationsToolbarProps = {
  onSearchChange: (search: ListSearch) => void
  search: ListSearch
}
