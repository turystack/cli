import { useQuery } from '@tanstack/react-query'

import { useDataOutcome } from '@turystack/react-hooks'

import { everyOwnOrganizationQueryOptions } from '@/support/every-row/every-row'

import { usePermissionReason } from '__SCOPE__/web-ui'
import { useGetProfile } from '@/~sdk/profile/get-profile'
import { switcherShown } from '@/features/organization/components/organization-switcher/organization-switcher'

// The card above the rail only with something to switch to; the rail's head names the company either way.
export function useOrganizationSwitcherShown(): boolean {
  const profile = useGetProfile().data
  const list = usePermissionReason([
    'console:organization.list',
  ])
  const query = useQuery({
    ...everyOwnOrganizationQueryOptions(),
    enabled: list.enabled,
  })
  const owned = useDataOutcome({
    query,
  })

  if (!profile) {
    return false
  }

  return switcherShown(profile, owned.status === 'success' ? owned.data : [])
}
