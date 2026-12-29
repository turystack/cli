import { useTranslations } from 'use-intl'

import { Badge, type BadgeVariant, Typography } from '@turystack/react-ui'

import type {
  OrganizationKind,
  OrganizationKindBadgeProps,
  OrganizationStatusBadgeProps,
} from './organization-badges.types'

const KIND_VARIANT = {
  customer: 'secondary',
  platform: 'purple',
} as const satisfies Record<OrganizationKind, BadgeVariant>


export function OrganizationKindBadge({ kind }: OrganizationKindBadgeProps) {
  const t = useTranslations('iam.organizations.kinds')

  return (
    <Badge
      size="sm"
      variant={KIND_VARIANT[kind]}
    >
      {t(kind)}
    </Badge>
  )
}

export function OrganizationStatusBadge({
  status,
}: OrganizationStatusBadgeProps) {
  const t = useTranslations('iam.organizations.statuses')

  // The rest state reads as plain text; only the exception is a badge.
  if (status === 'active') {
    return <Typography size="sm">{t(status)}</Typography>
  }

  return (
    <Badge
      size="sm"
      variant="warning"
    >
      {t(status)}
    </Badge>
  )
}
