import type { TeamTab } from '@/features/platform/support/team/team.search'

export type TeamPageHeaderProps = {
  onCreateRole: () => void
  onInvite: () => void
  tab: TeamTab
}
