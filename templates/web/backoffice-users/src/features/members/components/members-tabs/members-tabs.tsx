import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { Tabs } from '@turystack/react-ui'

import { usePermissionReason } from '__SCOPE__/web-ui'
import { useListInvitations } from '@/~sdk/invitation/list-invitations'
import type { MembersTabsProps } from '@/features/members/components/members-tabs/members-tabs.types'
import {
  MEMBERS_TAB,
  PENDING_INVITATIONS,
  PENDING_TAB,
} from '@/features/members/support/members/members.constants'

export function MembersTabs({
  members,
  onTabChange,
  pending,
  tab,
}: MembersTabsProps) {
  const t = useTranslations('iam.members')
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
    onTabChange(next === PENDING_TAB ? PENDING_TAB : undefined)
  }

  return (
    <Tabs block onChange={handleChange} value={tab ?? MEMBERS_TAB}>
      <Tabs.List ariaLabel={t('tabs')}>
        <Tabs.Trigger value={MEMBERS_TAB}>{t('members')}</Tabs.Trigger>
        <Tabs.Trigger count={count} value={PENDING_TAB}>
          {t('pending')}
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value={MEMBERS_TAB}>{members}</Tabs.Content>
      <Tabs.Content value={PENDING_TAB}>{pending}</Tabs.Content>
    </Tabs>
  )
}
