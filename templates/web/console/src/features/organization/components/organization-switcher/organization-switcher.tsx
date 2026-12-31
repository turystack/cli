import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { ScopeSwitcher, type ScopeSwitcherGroup } from '@turystack/react-ui'

import { everyOwnOrganizationQueryOptions } from '@/support/every-row/every-row'

import { useGetProfile } from '@/~sdk/profile/get-profile'
import { usePermissionReason } from '__SCOPE__/web-ui'
import type { OwnOrganization } from '@/~sdk/types/own-organization'
import type { Profile } from '@/~sdk/types/profile'
import type { OrganizationSwitcherOption } from '@/features/organization/components/organization-switcher/organization-switcher.types'
import { useOrganizationSessionSwitch } from '@/features/organization/hooks/use-organization-session-switch/use-organization-session-switch'
// turystack:if workspaces
import { WHOLE_ORGANIZATION_SCOPE } from '@/features/organization/support/organization/organization.constants'
// turystack:end

function organizationOption(
  organization: Pick<OwnOrganization, 'name' | 'organization_id' | 'slug'>,
): OrganizationSwitcherOption {
  return {
    description: `@${organization.slug}`,
    id: organization.organization_id,
    // turystack:if workspaces
    kind: 'organization',
    // turystack:end
    name: organization.name,
  }
}

// turystack:if workspaces
// Organizations listed only when there are several; workspaces only where the organization works in several.
// turystack:else
// Organizations listed only when there are several.
// turystack:end
export function switcherGroups(
  profile: Profile,
  organizations: OwnOrganization[],
  // turystack:if workspaces
  labels: {
    organizations: string
    whole: string
    workspaces: string
  },
  // turystack:else
  label: string,
  // turystack:end
): ScopeSwitcherGroup<OrganizationSwitcherOption>[] {
  const organization = profile.organization

  // The person lost the organization the session acted for: any other one is the way back in.
  if (!organization) {
    return [
      {
        // turystack:if workspaces
        label: labels.organizations,
        // turystack:else
        label,
        // turystack:end
        listed: true,
        options: organizations.map(organizationOption),
        value: null,
      },
    ]
  }

  const several = organizations.length > 1
  // turystack:if workspaces
  const groups: ScopeSwitcherGroup<OrganizationSwitcherOption>[] = [
  // turystack:else

  return [
  // turystack:end
    {
      // turystack:if workspaces
      label: labels.organizations,
      // turystack:else
      label,
      // turystack:end
      listed: several,
      options: several
        ? organizations.map(organizationOption)
        : [
            organizationOption(organization),
          ],
      value: organization.organization_id,
    },
  ]
  // turystack:if workspaces

  if (organization.workspace_mode === 'multi') {
    groups.push({
      label: labels.workspaces,
      options: [
        {
          description: organization.name,
          id: WHOLE_ORGANIZATION_SCOPE,
          kind: 'whole',
          name: labels.whole,
        },
        ...profile.workspaces.map((workspace) => ({
          description: organization.name,
          id: workspace.workspace_id,
          kind: 'workspace' as const,
          name: workspace.name,
        })),
      ],
      value: profile.workspace_id ?? WHOLE_ORGANIZATION_SCOPE,
    })
  }

  return groups
  // turystack:end
}

// Something to switch to, or another organization for who lost the one of the session.
export function switcherShown(
  profile: Profile,
  organizations: OwnOrganization[],
): boolean {
  const outside = profile.organization === null
  const several = organizations.length > 1
  // turystack:if workspaces
  const multi = profile.organization?.workspace_mode === 'multi'

  return outside || several || multi
  // turystack:else

  return outside || several
  // turystack:end
}

export function switcherValue(profile: Profile): string | null {
  // turystack:if workspaces
  const organization = profile.organization

  if (!organization) {
    return null
  }

  if (organization.workspace_mode !== 'multi') {
    return organization.organization_id
  }

  return profile.workspace_id ?? WHOLE_ORGANIZATION_SCOPE
  // turystack:else
  return profile.organization?.organization_id ?? null
  // turystack:end
}

export function OrganizationSwitcher() {
  const t = useTranslations('iam.switcher')
  const move = useOrganizationSessionSwitch()
  const switching = usePermissionReason([
    'console:session.switch',
  ])
  // turystack:if workspaces
  const switchingWorkspace = usePermissionReason([
    'console:session.switch_workspace',
  ])
  // turystack:end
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
  const organizations = owned.status === 'success' ? owned.data : []

  if (!profile) {
    return null
  }

  const alone = profile.organization === null && organizations.length === 0

  if (alone) {
    return null
  }

  function handleChange(_value: string, option: OrganizationSwitcherOption) {
    // turystack:if workspaces
    if (option.kind !== 'organization') {
      void move(
        {
          workspace_id: option.kind === 'workspace' ? option.id : null,
        },
        option.name,
      )

      return
    }

    // turystack:end
    void move(
      {
        organization_id: option.id,
      },
      option.name,
    )
  }

  // turystack:if workspaces
  function reasonOf(option: OrganizationSwitcherOption) {
    return option.kind === 'organization'
      ? switching.reason
      : switchingWorkspace.reason
  }
  // turystack:else
  function reasonOf() {
    return switching.reason
  }
  // turystack:end

  return (
    <ScopeSwitcher<OrganizationSwitcherOption>
      ariaLabel={t('label')}
      // turystack:if workspaces
      groups={switcherGroups(profile, organizations, {
        organizations: t('organizations'),
        whole: t('wholeOrganization'),
        workspaces: t('workspaces'),
      })}
      // turystack:else
      groups={switcherGroups(profile, organizations, t('organizations'))}
      // turystack:end
      onChange={handleChange}
      optionDescription="description"
      optionDisabledReason={reasonOf}
      optionLabel="name"
      optionValue="id"
      value={switcherValue(profile)}
      variant="card"
    />
  )
}
