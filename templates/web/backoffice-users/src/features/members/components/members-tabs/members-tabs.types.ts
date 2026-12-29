import type { ReactNode } from 'react'

import type { MembersTab } from '@/features/members/support/members/members.query'

export type MembersTabsProps = {
  members: ReactNode
  onTabChange: (tab: MembersTab) => void
  pending: ReactNode
  tab: MembersTab
}
