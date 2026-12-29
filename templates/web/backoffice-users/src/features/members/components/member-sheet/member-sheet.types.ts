import type { ActionImpactProps } from '@turystack/react-ui'

// turystack:if company
import type { TeamMember as Member } from '@/~sdk/types/team-member'
// turystack:else
import type { Member } from '@/~sdk/types/member'
// turystack:end

export type MemberRoleChangeDialogProps = Required<
  Pick<ActionImpactProps, 'onClose' | 'open'>
> & {
  member: Member
}

export type MemberRemovalDialogProps = Required<
  Pick<ActionImpactProps, 'onClose' | 'open'>
> & {
  member: Member
  onRemoved: () => void
}

export type MemberDetailsProps = {
  member: Member
}

export type MemberSheetProps = {
  onDismiss: () => void
  openedMemberId: string | undefined
}
