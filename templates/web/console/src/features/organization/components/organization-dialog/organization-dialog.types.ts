import type { ModalProps } from '@turystack/react-ui'

import type { Profile } from '@/~sdk/types/profile'

export type OrganizationDialogProps = Required<Pick<ModalProps, 'open'>> & {
  onClose: () => void
  organization: Pick<NonNullable<Profile['organization']>, 'organization_id'>
}
