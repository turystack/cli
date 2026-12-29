import { useTranslations } from 'use-intl'

import { type DataQuery, useDataOutcome } from '@turystack/react-hooks'
import { Tabs } from '@turystack/react-ui'

import type { OrganizationDetailTabsProps } from './organization-detail-tabs.types'
// turystack:if company_invite_only
import { useGetOrganization } from '@/~sdk/organization/get-organization'
// turystack:end
import {
  type ListOrganizationMembersData,
  useListOrganizationMembers,
} from '@/~sdk/organization/list-organization-members'
import {
// turystack:if company_invite_only
  INVITATIONS_TAB,
// turystack:end
  MEMBERS_TAB,
  OVERVIEW_TAB,
} from '@/features/platform/support/platform/platform.constants'

// turystack:if company_invite_only
const TABS = [
  INVITATIONS_TAB,
  MEMBERS_TAB,
] as const

// turystack:end
export function OrganizationDetailTabs({
// turystack:if company_invite_only
  invitations,
// turystack:end
  members,
  onTabChange,
  organizationId,
  overview,
  tab,
}: OrganizationDetailTabsProps) {
  const t = useTranslations('iam.organizations')
  // The count is the API's total, never the rows on screen.
  const query: DataQuery<ListOrganizationMembersData> =
    useListOrganizationMembers({
      limit: 1,
      organization_id: organizationId,
    })
  const page = useDataOutcome({
    empty: () => false,
    query,
  })
  const meta = page.status === 'success' ? page.data.meta : undefined
  const count = meta?.mode === 'page' ? meta.total_items : undefined

// turystack:if company_invite_only
  const organization = useGetOrganization({
    organization_id: organizationId,
  })
  // The platform invites its own people from the team's page.
  const isCustomer = organization.data?.kind === 'customer'

  function handleChange(next: string) {
    onTabChange(TABS.find((candidate) => candidate === next))
  }
// turystack:else
  function handleChange(next: string) {
    onTabChange(next === MEMBERS_TAB ? MEMBERS_TAB : undefined)
  }
// turystack:end

  return (
    <Tabs block onChange={handleChange} value={tab ?? OVERVIEW_TAB}>
      <Tabs.List ariaLabel={t('detail')}>
        <Tabs.Trigger value={OVERVIEW_TAB}>{t('overview')}</Tabs.Trigger>
        <Tabs.Trigger count={count} value={MEMBERS_TAB}>
          {t('members')}
        </Tabs.Trigger>
{/* turystack:if company_invite_only */}
        {isCustomer ? (
          <Tabs.Trigger value={INVITATIONS_TAB}>
            {t('invitations')}
          </Tabs.Trigger>
        ) : null}
{/* turystack:end */}
      </Tabs.List>
      <Tabs.Content value={OVERVIEW_TAB}>{overview}</Tabs.Content>
      <Tabs.Content value={MEMBERS_TAB}>{members}</Tabs.Content>
{/* turystack:if company_invite_only */}
      <Tabs.Content value={INVITATIONS_TAB}>{invitations}</Tabs.Content>
{/* turystack:end */}
    </Tabs>
  )
}
