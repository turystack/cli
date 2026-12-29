import type { ActionImpactProps } from '@turystack/react-ui'

import type { PlatformOrganization } from '@/~sdk/types/platform-organization'

export type OrganizationSuspensionProps = Required<
  Pick<ActionImpactProps, 'onClose' | 'open'>
> & {
  organization: Pick<PlatformOrganization, 'name' | 'organization_id'>
}
