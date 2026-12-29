import type { PlatformRole } from '@/~sdk/types/platform-role'
import type {
  PeopleKind,
  PeopleSearch,
} from '@/features/platform/support/platform/platform.types'

export type RoleRow = PlatformRole

export type RoleTableProps = {
  kind: PeopleKind
  onSearchChange: (search: PeopleSearch) => void
  search: PeopleSearch
}
