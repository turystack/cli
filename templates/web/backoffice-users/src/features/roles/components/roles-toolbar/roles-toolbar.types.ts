import type { RolesSearch } from '@/features/roles/support/roles/roles.query'

export type RolesToolbarProps = {
  onSearchChange: (search: RolesSearch) => void
  search: RolesSearch
}
