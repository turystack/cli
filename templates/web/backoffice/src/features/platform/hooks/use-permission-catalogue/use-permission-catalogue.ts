import { useDataOutcome } from '@turystack/react-hooks'

import { chosenKeysOf } from '__SCOPE__/web-ui'
import { useListPermissions } from '@/~sdk/permission/list-permissions'
import type { PlatformRole as Role } from '@/~sdk/types/platform-role'
import { PERMISSION_CATALOGUE_PAGE } from '@/features/platform/support/platform/platform.constants'

export function usePermissionCatalogue() {
  const query = useListPermissions(PERMISSION_CATALOGUE_PAGE)
  const catalogue = useDataOutcome({
    query,
    select: (page) => page.data,
  })

  // Only the catalogue says what every role gives: without it the number would be larger than what opening the role shows.
  function chosenCountOf(role: Pick<Role, 'permissions'>): number | undefined {
    return catalogue.status === 'success'
      ? chosenKeysOf(role.permissions, catalogue.data).length
      : undefined
  }

  return {
    catalogue,
    chosenCountOf,
  }
}
