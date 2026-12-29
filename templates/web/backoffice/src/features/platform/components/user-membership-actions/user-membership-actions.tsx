import { useTranslations } from 'use-intl'

import { EyeIcon } from '@turystack/react-icons'
import { ActionMenu } from '@turystack/react-ui'

import type { UserMembershipActionsProps } from '@/features/platform/components/user-membership-actions/user-membership-actions.types'

export function UserMembershipActions({ membership, onView }: UserMembershipActionsProps) {
  const tApp = useTranslations('app.actions')

  return (
    <ActionMenu
      actions={[
        {
          id: 'view',
          label: tApp('viewDetails'),
          leftSection: <EyeIcon size={16} />,
          onSelect: () => onView(membership),
        },
      ]}
      ariaLabel={tApp('optionsOf', {
        name: membership.organization.name,
      })}
    />
  )
}
