// turystack:file-if company_invite_only
import type { SheetProps } from '@turystack/react-ui'

import type { OrganizationOwnerFormProps } from '@/features/platform/components/organization-owner-form/organization-owner-form.types'

export type OrganizationOwnerSheetProps = Pick<OrganizationOwnerFormProps, 'organization'> &
  Pick<SheetProps, 'open'> & {
    onClose: () => void
  }
