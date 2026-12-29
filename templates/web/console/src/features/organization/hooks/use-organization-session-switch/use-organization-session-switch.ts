import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'use-intl'

import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { toast } from '@turystack/react-ui'

import { reportError } from '__SCOPE__/web-ui'
import { getProfile } from '@/~sdk/profile/get-profile'
import {
  type SwitchSessionBody,
  switchSession,
} from '@/~sdk/session/switch-session'
// turystack:if workspaces
import {
  type SwitchWorkspaceBody,
  switchWorkspace,
} from '@/~sdk/session/switch-workspace'
// turystack:end

// turystack:if workspaces
// Moves the session to another organization or workspace; the API answers the profile of the new scope.
// turystack:else
// Moves the session to another organization; the API answers the profile there.
// turystack:end
export function useOrganizationSessionSwitch() {
  const t = useTranslations('iam.switcher')
  const errorText = useErrorText()
  const queryClient = useQueryClient()

  // turystack:if workspaces
  return async function move(
    input: SwitchSessionBody | SwitchWorkspaceBody,
    name: string,
  ) {
  // turystack:else
  return async function move(input: SwitchSessionBody, name: string) {
  // turystack:end
    try {
      // turystack:if workspaces
      const next =
        'organization_id' in input
          ? await switchSession.fetch({
              body: input,
            })
          : await switchWorkspace.fetch({
              body: input,
            })
      // turystack:else
      const next = await switchSession.fetch({
        body: input,
      })
      // turystack:end

      queryClient.setQueryData(getProfile.key(), next)
      toast.success(
        t('switched', {
          name,
        }),
      )
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
      }

      toast.error(t('notSwitched'), {
        description: errorText(error),
      })
    }
  }
}
