import type { PeopleSearch } from '@/features/platform/support/platform/platform.types'

export type UsersToolbarProps = {
  onSearchChange: (search: PeopleSearch) => void
  search: PeopleSearch
}
