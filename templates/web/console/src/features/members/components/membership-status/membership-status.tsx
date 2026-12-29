import { useTranslations } from 'use-intl'

import { Badge, Typography } from '@turystack/react-ui'

import type { MembershipStatusProps } from '@/features/members/components/membership-status/membership-status.types'

export function MembershipStatus({ status }: MembershipStatusProps) {
  const t = useTranslations('iam.members.status')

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
