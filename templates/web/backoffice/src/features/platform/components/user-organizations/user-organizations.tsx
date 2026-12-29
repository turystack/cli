import { useTranslations } from 'use-intl'

import { Badge, Flex, Tooltip, Typography } from '@turystack/react-ui'
import { unique } from '@turystack/utils'

import type { UserOrganizationsProps } from '@/features/platform/components/user-organizations/user-organizations.types'

const SHOWN = 2

export function UserOrganizations({ memberships }: UserOrganizationsProps) {
  const t = useTranslations('iam.people')
  const names = unique(
    memberships.map((membership) => membership.organization.name),
  )
  const shown = names.slice(0, SHOWN)
  const rest = names.slice(SHOWN)

  return (
    <Flex
      align="center"
      gap="xs"
      wrap="nowrap"
    >
      <Typography
        size="sm"
        truncate
      >
        {shown.join(', ')}
      </Typography>
      {rest.length > 0 ? (
        <Tooltip content={rest.join(', ')}>
          <Badge
            size="sm"
            variant="secondary"
          >
            {t('moreOrganizations', {
              count: rest.length,
            })}
          </Badge>
        </Tooltip>
      ) : null}
    </Flex>
  )
}
