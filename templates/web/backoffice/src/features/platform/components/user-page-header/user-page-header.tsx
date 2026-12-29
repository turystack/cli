import { useTranslations } from 'use-intl'

import { type DataQuery, useDataOutcome } from '@turystack/react-hooks'
import { UsersIcon } from '@turystack/react-icons'

import type { UserPageHeaderProps } from './user-page-header.types'
import { ApplicationPageHeader, usePageOffer } from '__SCOPE__/web-ui'
import type { PlatformUser } from '@/~sdk/types/platform-user'
import { useGetUser } from '@/~sdk/user/get-user'
import { PAGE_PERMISSIONS } from '@/support/page-permissions/page-permissions.constants'

const LIST = {
  customer: {
    href: '/customers',
    namespace: 'iam.customers',
  },
  platform: {
    href: '/team',
    namespace: 'iam.team',
  },
} as const

export function UserPageHeader({ kind, userId }: UserPageHeaderProps) {
  const t = useTranslations('iam.people')
  const offersPage = usePageOffer(PAGE_PERMISSIONS)
  const tList = useTranslations(LIST[kind].namespace)
  const query: DataQuery<PlatformUser> = useGetUser({
    user_id: userId,
  })
  const outcome = useDataOutcome({
    query,
  })
  const { href } = LIST[kind]
  const title = outcome.status === 'success' ? outcome.data.name : t('detail')

  return (
    <ApplicationPageHeader
      back={
        offersPage(href)
          ? {
              href,
              label: tList('title'),
            }
          : undefined
      }
      eyebrow={t('detail')}
      icon={<UsersIcon size={16} />}
      title={title}
    />
  )
}
