import type { ConfirmProps } from '@turystack/react-ui'

import type { Invitation } from '@/~sdk/types/invitation'

export type InvitationDialogProps = {
  invitation: Invitation
  onClose: ConfirmProps['onClose']
  open: ConfirmProps['open']
}

export type InvitationDetailsProps = {
  invitation: Invitation
}

export type InvitationSheetProps = {
  invitation: string | undefined
  onDismiss: () => void
}

export type InvitationWrite<Written extends Invitation> = () => Promise<Written>
