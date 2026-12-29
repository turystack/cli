import type { ReactNode } from 'react'

import type { TeamTab } from '@/features/platform/support/team/team.search'

export type TeamTabsProps = {
  invitations: ReactNode
  members: ReactNode
  onTabChange: (tab: TeamTab) => void
  roles: ReactNode
  tab: TeamTab
}
