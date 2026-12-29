import type { ReactNode } from 'react'

import type { UserTab } from '@/features/platform/support/platform/platform.types'

export type UserDetailTabsProps = {
  memberships: ReactNode
  onTabChange: (tab: UserTab) => void
  overview: ReactNode
  tab: UserTab
  userId: string
}
