import type { ActionImpactProps } from '@turystack/react-ui'

import type { Member } from '@/~sdk/types/member'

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

export type MembershipSheetProps = {
  membership: string | undefined
  onDismiss: () => void
}
