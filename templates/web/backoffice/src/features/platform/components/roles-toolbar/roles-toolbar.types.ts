import type {
  PeopleKind,
  PeopleSearch,
} from '@/features/platform/support/platform/platform.types'

export type RolesToolbarProps = {
  kind: PeopleKind
  onSearchChange: (search: PeopleSearch) => void
  search: PeopleSearch
}
