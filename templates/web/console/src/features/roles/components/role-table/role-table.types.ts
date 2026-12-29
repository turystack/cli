import type { RolesSearch } from '@/features/roles/support/roles/roles.query'

export type RoleTableProps = {
  onSearchChange: (search: RolesSearch) => void
  search: RolesSearch
}
