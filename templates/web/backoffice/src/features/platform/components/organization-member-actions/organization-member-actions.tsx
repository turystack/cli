import { useTranslations } from 'use-intl'

import { EyeIcon } from '@turystack/react-icons'
import { ActionMenu } from '@turystack/react-ui'

import type { OrganizationMemberActionsProps } from '@/features/platform/components/organization-member-actions/organization-member-actions.types'

export function OrganizationMemberActions({ member, onView }: OrganizationMemberActionsProps) {
  const tApp = useTranslations('app.actions')

  return (
    <ActionMenu
      actions={[
        {
          id: 'view',
          label: tApp('viewDetails'),
          leftSection: <EyeIcon size={16} />,
          onSelect: () => onView(member),
        },
      ]}
      ariaLabel={tApp('optionsOf', {
        name: member.user.name,
      })}
    />
  )
}
