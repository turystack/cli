import { useTranslations } from 'use-intl'

import { type DataQuery, useDataOutcome } from '@turystack/react-hooks'
import { Building2Icon } from '@turystack/react-icons'

import type { OrganizationPageHeaderProps } from './organization-page-header.types'
import { ApplicationPageHeader, usePermissionReason } from '__SCOPE__/web-ui'
import { useGetOrganization } from '@/~sdk/organization/get-organization'
import type { PlatformOrganization } from '@/~sdk/types/platform-organization'
import { OrganizationKindBadge } from '@/features/platform/components/organization-badges/organization-badges'

export function OrganizationPageHeader({
  listHref,
  organizationId,
}: OrganizationPageHeaderProps) {
  const t = useTranslations('iam.organizations')
  const read = usePermissionReason([
    'backoffice:organization.read',
  ])
  const query: DataQuery<PlatformOrganization> = useGetOrganization(
    {
      organization_id: organizationId,
    },
    {
      enabled: read.enabled,
    },
  )
  const outcome = useDataOutcome({
    query,
  })
  const organization = outcome.status === 'success' ? outcome.data : undefined

  return (
    <ApplicationPageHeader
      back={{
        href: listHref,
        label: t('title'),
      }}
      badge={
        organization ? (
          <OrganizationKindBadge kind={organization.kind} />
        ) : undefined
      }
      eyebrow={t('detail')}
      icon={<Building2Icon size={16} />}
      title={organization?.name ?? t('detail')}
    />
  )
}
