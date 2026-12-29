import type { ReactNode } from 'react'

import type { PeopleTab } from '@/features/platform/support/platform/platform.types'

export type PeopleTabsProps = {
  onTabChange: (tab: PeopleTab) => void
  roles: ReactNode
  tab: PeopleTab
  users: ReactNode
}
