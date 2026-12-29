import { useTranslations } from 'use-intl'

import { PlusIcon, ShieldIcon } from '@turystack/react-icons'
import { Button } from '@turystack/react-ui'

import { InviteAction } from '@/features/members/components/invite-action/invite-action'
import type { TeamPageHeaderProps } from '@/features/platform/components/team-page-header/team-page-header.types'
import { ROLES_TAB } from '@/features/platform/support/platform/platform.constants'
import { ApplicationPageHeader, usePermissionReason } from '__SCOPE__/web-ui'

export function TeamPageHeader({
  onCreateRole,
  onInvite,
  tab,
}: TeamPageHeaderProps) {
  const t = useTranslations('iam.team')
  const tRoles = useTranslations('iam.roles')
  const createRole = usePermissionReason([
    'backoffice:role.create',
  ])

  return (
    <ApplicationPageHeader
      action={
        tab === ROLES_TAB ? (
          <Button
            disabledReason={createRole.reason}
            leftSection={<PlusIcon size={16} />}
            loading={createRole.loading}
            onClick={onCreateRole}
          >
            {tRoles('new')}
          </Button>
        ) : (
          <InviteAction onInvite={onInvite} />
        )
      }
      description={t('description')}
      icon={<ShieldIcon size={16} />}
      title={t('title')}
    />
  )
}
