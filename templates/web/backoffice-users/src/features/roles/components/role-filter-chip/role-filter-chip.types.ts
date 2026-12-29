import type { ListSearch } from '__SCOPE__/web-ui'

export type RoleFilterChipProps = {
  onSelectionChange: (selection: ListSearch['role_id']) => void
  // The roles chosen, as the list's query spells them.
  selection: ListSearch['role_id']
}
