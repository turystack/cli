// turystack:file-if !company_invite_only
import type { ModalProps } from '@turystack/react-ui'

import type { OwnOrganization } from '@/~sdk/types/own-organization'

export type OrganizationCreationProps = Required<Pick<ModalProps, 'open'>> & {
  onClose: () => void
  onCreated: (organization: OwnOrganization) => Promise<unknown>
}
