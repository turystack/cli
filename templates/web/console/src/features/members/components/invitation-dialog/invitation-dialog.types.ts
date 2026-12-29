import type { ModalProps } from '@turystack/react-ui'

export type InvitationDialogProps = Pick<ModalProps, 'open'> & {
  onClose: () => void
}
