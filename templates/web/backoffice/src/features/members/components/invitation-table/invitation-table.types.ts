import type { MemberTableProps } from '@/features/members/components/member-table/member-table.types'

export type InvitationTableProps = MemberTableProps & {
  onInvite: () => void
}
