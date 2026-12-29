import type { ModalProps } from '@turystack/react-ui'

export type InvitationDialogProps = Required<Pick<ModalProps, 'open'>> & {
  onClose: () => void
}
