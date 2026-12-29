import { useTranslations } from 'use-intl'

import { UserCheckIcon } from '@turystack/react-icons'

import { ApplicationPageHeader } from '__SCOPE__/web-ui'

import { InviteAction } from '@/features/members/components/invite-action/invite-action'
import type { MembersPageHeaderProps } from '@/features/members/components/members-page-header/members-page-header.types'

export function MembersPageHeader({ onInvite }: MembersPageHeaderProps) {
  const t = useTranslations('iam.members')

  return (
    <ApplicationPageHeader
      action={<InviteAction onInvite={onInvite} />}
      description={t('description')}
      icon={<UserCheckIcon size={16} />}
      title={t('title')}
    />
  )
}
