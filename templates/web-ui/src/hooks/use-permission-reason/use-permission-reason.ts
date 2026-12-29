import {
  type PermissionId,
  type ProtectedState,
  usePermissions,
  useProtected,
} from '@turystack/react-ui'
import { useTranslations } from 'use-intl'

import { usePermissionText } from '@/hooks/use-permission-text/use-permission-text.js'

/**
 * `useProtected` whose reason names the permission the session lacks, in the
 * reader's language: the first of the keys it does not hold. A key the
 * catalogue does not word yet keeps the general reason. The action stays on
 * screen, inert, with it as its `disabledReason`.
 */
export function usePermissionReason(
  permissionIds: PermissionId[],
): ProtectedState {
  const t = useTranslations('iam.permissions')
  const { can } = usePermissions()
  const { titleOfKey } = usePermissionText()
  const state = useProtected(permissionIds)

  if (state.reason === undefined) {
    return state
  }

  const title = permissionIds
    .filter(
      (permissionId) =>
        !can([
          permissionId,
        ]),
    )
    .map(titleOfKey)
    .at(0)

  return {
    ...state,
    reason:
      title === undefined
        ? state.reason
        : t('denied', {
            permission: title,
          }),
  }
}
