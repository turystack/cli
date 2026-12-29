import { useTranslations } from 'use-intl'

import { Badge, Typography } from '@turystack/react-ui'

import type { MembershipStatusProps } from './membership-status.types'

export function MembershipStatus({ status }: MembershipStatusProps) {
  const t = useTranslations('iam.people.membershipStatus')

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
