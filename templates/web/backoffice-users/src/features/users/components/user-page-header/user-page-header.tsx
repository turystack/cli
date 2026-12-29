import { useTranslations } from 'use-intl'

import { type DataQuery, useDataOutcome } from '@turystack/react-hooks'
import { UsersIcon } from '@turystack/react-icons'

import type { UserPageHeaderProps } from './user-page-header.types'
import { ApplicationPageHeader } from '__SCOPE__/web-ui'
import type { PlatformUser } from '@/~sdk/types/platform-user'
import { useGetUser } from '@/~sdk/user/get-user'

export function UserPageHeader({ userId }: UserPageHeaderProps) {
  const t = useTranslations('iam.people')
  const query: DataQuery<PlatformUser> = useGetUser({
    user_id: userId,
  })
  const outcome = useDataOutcome({
    query,
  })
  const title = outcome.status === 'success' ? outcome.data.name : t('detail')

  return (
    <ApplicationPageHeader
      back={{
        href: '/users',
        label: t('title'),
      }}
      eyebrow={t('detail')}
      icon={<UsersIcon size={16} />}
      title={title}
    />
  )
}
