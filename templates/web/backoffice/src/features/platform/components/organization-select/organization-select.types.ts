import type { SelectSingleProps } from '@turystack/react-ui'

import type { PlatformOrganization } from '@/~sdk/types/platform-organization'

type OrganizationOption = PlatformOrganization

type CustomerSelectProps = SelectSingleProps<OrganizationOption>

export type OrganizationSelectProps = Pick<CustomerSelectProps, 'ariaLabel'> &
  Required<Pick<CustomerSelectProps, 'onChange' | 'placeholder' | 'value'>>
