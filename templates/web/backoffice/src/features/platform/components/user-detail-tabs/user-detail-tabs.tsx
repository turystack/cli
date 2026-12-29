import { useTranslations } from 'use-intl'

import { type DataQuery, useDataOutcome } from '@turystack/react-hooks'
import { Tabs } from '@turystack/react-ui'

import type { UserDetailTabsProps } from './user-detail-tabs.types'
import {
  type ListUserMembershipsData,
  useListUserMemberships,
} from '@/~sdk/user/list-user-memberships'
import {
  MEMBERSHIPS_TAB,
  OVERVIEW_TAB,
} from '@/features/platform/support/platform/platform.constants'

export function UserDetailTabs({
  memberships,
  onTabChange,
  overview,
  tab,
  userId,
}: UserDetailTabsProps) {
  const t = useTranslations('iam.people')
  // The count is the API's total, never the rows on screen.
  const query: DataQuery<ListUserMembershipsData> = useListUserMemberships({
    limit: 1,
    user_id: userId,
  })
  const page = useDataOutcome({
    empty: () => false,
    query,
  })
  const meta = page.status === 'success' ? page.data.meta : undefined
  const count = meta?.mode === 'page' ? meta.total_items : undefined

  function handleChange(next: string) {
    onTabChange(next === MEMBERSHIPS_TAB ? MEMBERSHIPS_TAB : undefined)
  }

  return (
    <Tabs block onChange={handleChange} value={tab ?? OVERVIEW_TAB}>
      <Tabs.List ariaLabel={t('detail')}>
        <Tabs.Trigger value={OVERVIEW_TAB}>{t('overview')}</Tabs.Trigger>
        <Tabs.Trigger count={count} value={MEMBERSHIPS_TAB}>
          {t('memberships')}
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value={OVERVIEW_TAB}>{overview}</Tabs.Content>
      <Tabs.Content value={MEMBERSHIPS_TAB}>{memberships}</Tabs.Content>
    </Tabs>
  )
}
