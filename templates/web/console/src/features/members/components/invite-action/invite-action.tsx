import { useTranslations } from 'use-intl'

import { UserPlusIcon } from '@turystack/react-icons'
import { Button } from '@turystack/react-ui'

// turystack:if !workspaces
import { usePermissionReason } from '__SCOPE__/web-ui'
// turystack:end
import type { InviteActionProps } from '@/features/members/components/invite-action/invite-action.types'
// turystack:if workspaces
import { useOrganizationProtected } from '@/hooks/use-organization-protected/use-organization-protected'
// turystack:end

export function InviteAction({ onInvite }: InviteActionProps) {
  const t = useTranslations('iam.invitations')
  // turystack:if workspaces
  const invite = useOrganizationProtected([
  // turystack:else
  const invite = usePermissionReason([
  // turystack:end
    'console:member.invite',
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
