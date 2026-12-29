import { useTranslations } from 'use-intl'

import { Badge, type BadgeVariant } from '@turystack/react-ui'

import type { InvitationStatusProps } from '@/features/invitation/components/invitation-status/invitation-status.types.js'

const VARIANT = {
  accepted: 'success',
  expired: 'secondary',
  pending: 'info',
  revoked: 'secondary',
} as const satisfies Record<InvitationStatusProps['status'], BadgeVariant>

export function InvitationStatus({ status }: InvitationStatusProps) {
  const t = useTranslations('iam.invitations.status')

  return (
    <Badge
      size="sm"
      variant={VARIANT[status]}
    >
      {t(status)}
    </Badge>
  )
}
