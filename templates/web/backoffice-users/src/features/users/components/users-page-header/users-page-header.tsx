import { useTranslations } from 'use-intl'

import { UsersIcon } from '@turystack/react-icons'

import { ApplicationPageHeader } from '__SCOPE__/web-ui'
// turystack:if customer_by_team

import { UserCreateAction } from '@/features/users/components/user-create-action/user-create-action'
import type { UsersPageHeaderProps } from '@/features/users/components/users-page-header/users-page-header.types'
// turystack:end

// turystack:if customer_by_team
export function UsersPageHeader({ onCreate }: UsersPageHeaderProps) {
// turystack:else
export function UsersPageHeader() {
// turystack:end
  const t = useTranslations('iam.people')

  return (
    <ApplicationPageHeader
      // turystack:if customer_by_team
      action={<UserCreateAction onCreate={onCreate} />}
      // turystack:end
      description={t('description')}
      icon={<UsersIcon size={16} />}
      title={t('title')}
    />
  )
}
