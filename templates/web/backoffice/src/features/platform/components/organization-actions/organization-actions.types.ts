import type { OrganizationRow } from '@/features/platform/components/organization-table/organization-table.types'

export type OrganizationActionsProps = {
  onView: (organization: OrganizationRow) => void
  organization: OrganizationRow
}
