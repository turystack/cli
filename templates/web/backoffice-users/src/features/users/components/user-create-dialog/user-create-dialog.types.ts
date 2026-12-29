// turystack:file-if customer_by_team
import type { ModalProps } from '@turystack/react-ui'

export type UserCreateDialogProps = Pick<ModalProps, 'open'> & {
  onClose: () => void
}
