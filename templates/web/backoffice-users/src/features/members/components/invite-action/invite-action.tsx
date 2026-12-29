import { useTranslations } from 'use-intl'

import { UserPlusIcon } from '@turystack/react-icons'
import { Button } from '@turystack/react-ui'

import { usePermissionReason } from '__SCOPE__/web-ui'

import type { InviteActionProps } from '@/features/members/components/invite-action/invite-action.types'

export function InviteAction({ onInvite }: InviteActionProps) {
  const t = useTranslations('iam.invitations')
  const invite = usePermissionReason([
    'backoffice:member.invite',
  ])

  return (
    <Button
      disabledReason={invite.reason}
      leftSection={<UserPlusIcon size={16} />}
      loading={invite.loading}
      onClick={onInvite}
    >
      {t('invite')}
    </Button>
  )
}
