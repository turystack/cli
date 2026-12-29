// turystack:file-if workspaces
import { useTranslations } from 'use-intl'

import type { PermissionId, ProtectedState } from '@turystack/react-ui'

import { usePermissionReason } from '__SCOPE__/web-ui'
import { useGetProfile } from '@/~sdk/profile/get-profile'

// What reaches the whole organization is closed to a session inside one workspace, whatever the role holds.
export function useOrganizationProtected(
  permissionIds: PermissionId[],
): ProtectedState {
  const t = useTranslations('iam.organization')
  const state = usePermissionReason(permissionIds)
  const profile = useGetProfile()
  const insideWorkspace =
    profile.data !== undefined && profile.data.workspace_id !== null

  if (!insideWorkspace || state.reason !== undefined) {
    return state
  }

  return {
    ...state,
    enabled: false,
    reason: t('wholeRequired'),
  }
}
