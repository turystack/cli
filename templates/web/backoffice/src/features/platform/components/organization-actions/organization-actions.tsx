import { useTranslations } from 'use-intl'

import { BanIcon, CircleCheckIcon, EyeIcon } from '@turystack/react-icons'
import { ActionMenu } from '@turystack/react-ui'

import type { OrganizationActionsProps } from '@/features/platform/components/organization-actions/organization-actions.types'
import { useOrganizationStatusChange } from '@/features/platform/hooks/use-organization-status-change/use-organization-status-change'
import { offeredActions } from '@/support/action-offer/action-offer'

export function OrganizationActions({
  onView,
  organization,
}: OrganizationActionsProps) {
  const tApp = useTranslations('app.actions')
  const statusChange = useOrganizationStatusChange(organization)
  const StatusIcon = statusChange.suspended ? CircleCheckIcon : BanIcon

  return (
    <>
      <ActionMenu
        actions={offeredActions([
          {
            id: 'view',
            label: tApp('viewDetails'),
            leftSection: <EyeIcon size={16} />,
            onSelect: () => onView(organization),
          },
          {
            disabledReason: statusChange.reason,
            divided: true,
            id: 'status',
            label: statusChange.label,
            leftSection: <StatusIcon size={16} />,
            onSelect: statusChange.onSelect,
            variant: statusChange.suspended ? undefined : 'destructive',
            verdict: statusChange.verdict,
          },
        ])}
        ariaLabel={tApp('optionsOf', {
          name: organization.name,
        })}
      />
      {statusChange.dialogs}
    </>
  )
}
