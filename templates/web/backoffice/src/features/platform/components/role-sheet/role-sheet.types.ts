import type { PeopleKind } from '@/features/platform/support/platform/platform.types'

export type RoleSheetProps = {
  editing: boolean
  kind: PeopleKind
  onClose: () => void
  openedRoleId: string | undefined
}
