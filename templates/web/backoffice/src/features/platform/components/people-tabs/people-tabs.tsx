import { useTranslations } from 'use-intl'

import { Tabs } from '@turystack/react-ui'

import type { PeopleTabsProps } from '@/features/platform/components/people-tabs/people-tabs.types'
import {
  ROLES_TAB,
  USERS_TAB,
} from '@/features/platform/support/platform/platform.constants'

export function PeopleTabs({
  onTabChange,
  roles,
  tab,
  users,
}: PeopleTabsProps) {
  const t = useTranslations('iam.customers')

  function handleChange(next: string) {
    onTabChange(next === ROLES_TAB ? ROLES_TAB : undefined)
  }

  return (
    <Tabs
      block
      onChange={handleChange}
      value={tab ?? USERS_TAB}
    >
      <Tabs.List ariaLabel={t('tabs')}>
        <Tabs.Trigger value={USERS_TAB}>{t('users')}</Tabs.Trigger>
        <Tabs.Trigger value={ROLES_TAB}>{t('roles')}</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value={USERS_TAB}>{users}</Tabs.Content>
      <Tabs.Content value={ROLES_TAB}>{roles}</Tabs.Content>
    </Tabs>
  )
}
