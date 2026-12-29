import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { Tabs } from '@turystack/react-ui'

import { usePermissionReason } from '__SCOPE__/web-ui'
import { useListInvitations } from '@/~sdk/invitation/list-invitations'
import type { TeamTabsProps } from '@/features/platform/components/team-tabs/team-tabs.types'
import {
  MEMBERS_TAB,
  PENDING_INVITATIONS,
  PENDING_TAB,
  ROLES_TAB,
} from '@/features/platform/support/platform/platform.constants'

export function TeamTabs({
  invitations,
  members,
  onTabChange,
  roles,
  tab,
}: TeamTabsProps) {
  const t = useTranslations('iam.team')
  const read = usePermissionReason([
    'backoffice:member.read',
  ])
  // The count is the API's total of the pending invitations, never the rows on screen.
  const query = useListInvitations(
    {
      limit: 1,
      status: PENDING_INVITATIONS,
    },
    {
      enabled: read.enabled,
    },
  )
  const page = useDataOutcome({
    empty: () => false,
    query,
  })
  const waiting = page.status === 'success' ? page.data.meta : undefined
  const count = waiting?.mode === 'page' ? waiting.total_items : undefined

  function handleChange(next: string) {
    onTabChange(
      next === PENDING_TAB || next === ROLES_TAB ? next : undefined,
    )
  }

  return (
    <Tabs block onChange={handleChange} value={tab ?? MEMBERS_TAB}>
      <Tabs.List ariaLabel={t('tabs')}>
        <Tabs.Trigger value={MEMBERS_TAB}>{t('members')}</Tabs.Trigger>
        <Tabs.Trigger count={count} value={PENDING_TAB}>
          {t('invitations')}
        </Tabs.Trigger>
        <Tabs.Trigger value={ROLES_TAB}>{t('roles')}</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value={MEMBERS_TAB}>{members}</Tabs.Content>
      <Tabs.Content value={PENDING_TAB}>{invitations}</Tabs.Content>
      <Tabs.Content value={ROLES_TAB}>{roles}</Tabs.Content>
    </Tabs>
  )
}
