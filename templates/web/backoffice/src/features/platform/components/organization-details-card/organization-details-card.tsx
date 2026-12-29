import { useTranslations } from 'use-intl'

import { type DataQuery, useDataOutcome } from '@turystack/react-hooks'
import {
  Card,
  DateText,
  DescriptionList,
  Flex,
  Loaded,
  Typography,
} from '@turystack/react-ui'

import type {
  OrganizationDetailsCardProps,
  OrganizationDetailsProps,
} from './organization-details-card.types'
import { ApplicationReadFailure } from '__SCOPE__/web-ui'
import { useGetOrganization } from '@/~sdk/organization/get-organization'
import { OrganizationStatusBadge } from '@/features/platform/components/organization-badges/organization-badges'
import { OrganizationStatusCard } from '@/features/platform/components/organization-status-card/organization-status-card'

function OrganizationDetails({ organization }: OrganizationDetailsProps) {
  const t = useTranslations('iam.organizations')

  return (
    <Flex align="stretch" direction="column" gap="md">
      <OrganizationStatusCard organization={organization} />
      <Card>
        <Card.Header>
          <Card.Title headingLevel={2}>{t('identification')}</Card.Title>
        </Card.Header>
        <Card.Content>
          <DescriptionList
            dividers
            items={[
              {
                copyable: organization.slug,
                key: 'slug',
                label: t('slug'),
                value: (
                  <Typography mono size="sm">
                    {`@${organization.slug}`}
                  </Typography>
                ),
              },
              {
                key: 'kind',
                label: t('kindLabel'),
                value: t(`kinds.${organization.kind}`),
              },
              {
                key: 'status',
                label: t('status'),
                value: <OrganizationStatusBadge status={organization.status} />,
              },
              // turystack:if workspaces
              {
                key: 'workspace_mode',
                label: t('modeLabel'),
                value: t(`modes.${organization.workspace_mode}`),
              },
              // turystack:end
              {
                key: 'created_at',
                label: t('created'),
                value: (
                  <DateText
                    inheritColor
                    size="inherit"
                    value={organization.created_at}
                    variant="timestamp"
                  />
                ),
              },
            ]}
            layout="inline"
          />
        </Card.Content>
      </Card>
    </Flex>
  )
}

export function OrganizationDetailsCard({
  organizationId,
}: OrganizationDetailsCardProps) {
  const query: DataQuery<OrganizationDetailsProps['organization']> =
    useGetOrganization({
      organization_id: organizationId,
    })
  const outcome = useDataOutcome({
    query,
  })

  return (
    <Loaded
      errorSection={
        outcome.status === 'error' ? (
          <ApplicationReadFailure
            error={outcome.error}
            onRetry={outcome.retry}
          />
        ) : undefined
      }
      outcome={outcome}
      size="sm"
    >
      {(organization) => <OrganizationDetails organization={organization} />}
    </Loaded>
  )
}
