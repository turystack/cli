import type { UserRow } from '@/features/users/components/user-table/user-table.types'

export type UserActionsProps = {
  onView: (user: UserRow) => void
  user: UserRow
}
