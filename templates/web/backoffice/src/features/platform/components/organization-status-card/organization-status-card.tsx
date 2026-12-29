import { useTranslations } from 'use-intl'

import { CircleCheckIcon, TriangleAlertIcon } from '@turystack/react-icons'
import { Button, Card, DateText, Flex, Typography } from '@turystack/react-ui'

import type { OrganizationStatusCardProps } from './organization-status-card.types'
import { useOrganizationStatusChange } from '@/features/platform/hooks/use-organization-status-change/use-organization-status-change'
import { isActionOffered } from '@/support/action-offer/action-offer'

export function OrganizationStatusCard({
  organization,
}: OrganizationStatusCardProps) {
  const t = useTranslations('iam.organizations')
  const statusChange = useOrganizationStatusChange(organization)
  const active = !statusChange.suspended

  return (
    <Card>
      <Card.Content>
        <Flex align="center" gap="md" justify="between" wrap="wrap">
          <Flex align="center" gap="md">
            {active ? (
              <CircleCheckIcon size={20} />
            ) : (
              <TriangleAlertIcon size={20} />
            )}
            <Flex align="stretch" direction="column" gap="none">
              <Typography weight="medium">
                {active ? t('activeTitle') : t('suspendedTitle')}
              </Typography>
              <Typography size="sm" variant="muted">
                {active ? (
                  <>
                    {t('activeSince')}{' '}
                    <DateText
                      inheritColor
                      size="inherit"
                      value={organization.created_at}
                      variant="timestamp"
                    />
                  </>
                ) : (
                  t('suspendedDescription')
                )}
              </Typography>
            </Flex>
          </Flex>
          {isActionOffered(statusChange.verdict) ? (
            <Button
              disabledReason={statusChange.reason}
              onClick={statusChange.onSelect}
              size="sm"
              variant={active ? 'destructive' : 'outline'}
            >
              {statusChange.label}
            </Button>
          ) : null}
        </Flex>
      </Card.Content>
      {statusChange.dialogs}
    </Card>
  )
}
