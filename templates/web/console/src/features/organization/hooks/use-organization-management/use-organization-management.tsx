import { useTranslations } from 'use-intl'

import { type DataQuery, useDataOutcome } from '@turystack/react-hooks'
// turystack:if workspaces
import { Building2Icon, LayoutGridIcon } from '@turystack/react-icons'
// turystack:else
import { Building2Icon } from '@turystack/react-icons'
// turystack:end

import type { UserAccountManagement } from '__SCOPE__/web-ui'
import { useGetProfile } from '@/~sdk/profile/get-profile'
import type { Profile } from '@/~sdk/types/profile'
import { OrganizationManagement } from '@/features/organization/components/organization-management/organization-management'
// turystack:if workspaces
import { WorkspaceManagement } from '@/features/workspaces/components/workspace-management/workspace-management'
// turystack:end

function never() {
  return false
}

// turystack:if workspaces
// The organization's own settings, and its workspaces where it works in several: sections of the account's settings, never the rail's head.
// turystack:else
// The organization's own settings: a section of the account's settings, never the rail's head.
// turystack:end
export function useOrganizationManagement(): UserAccountManagement | undefined {
  const t = useTranslations('iam')
  const query: DataQuery<Profile> = useGetProfile()
  const outcome = useDataOutcome({
    empty: never,
    query,
  })
  const organization =
    outcome.status === 'success' ? outcome.data.organization : null

  if (!organization) {
    return undefined
  }

  // turystack:if workspaces
  const multi = organization.workspace_mode === 'multi'

  // turystack:end
  return {
    label: organization.name,
    sections: [
      {
        content: <OrganizationManagement organization={organization} />,
        description: t('organization.description'),
        icon: <Building2Icon size={16} />,
        id: 'organization',
        label: t('organization.title'),
      },
      // turystack:if workspaces
      ...(multi
        ? [
            {
              content: <WorkspaceManagement />,
              description: t('workspaces.description'),
              icon: <LayoutGridIcon size={16} />,
              id: 'workspaces',
              label: t('workspaces.title'),
            },
          ]
        : []),
      // turystack:end
    ],
  }
}
