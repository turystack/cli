import type { OrganizationMemberRow } from '@/features/platform/components/organization-members-card/organization-members-card.types'

export type OrganizationMemberActionsProps = {
  member: OrganizationMemberRow
  onView: (member: OrganizationMemberRow) => void
}
