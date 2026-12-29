import type { ConfirmProps } from '@turystack/react-ui'

import type { PlatformOrganization } from '@/~sdk/types/platform-organization'

export type OrganizationReinstatementProps = Required<
  Pick<ConfirmProps, 'onClose' | 'open'>
> & {
  organization: Pick<PlatformOrganization, 'name' | 'organization_id'>
}
