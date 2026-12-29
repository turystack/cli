import type { ActionImpactProps } from '@turystack/react-ui'

import type { Profile } from '@/~sdk/types/profile'

export type OrganizationDeletionProps = Required<
  Pick<ActionImpactProps, 'onClose' | 'open'>
> & {
  organization: Pick<
    NonNullable<Profile['organization']>,
    'name' | 'organization_id'
  >
}
