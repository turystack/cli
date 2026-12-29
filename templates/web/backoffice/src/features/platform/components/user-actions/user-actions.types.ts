import type { UserRow } from '@/features/platform/components/user-table/user-table.types'

export type UserActionsProps = {
  onView: (user: UserRow) => void
  user: UserRow
}
