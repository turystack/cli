import { useTranslations } from 'use-intl'

import { EyeIcon } from '@turystack/react-icons'
import { ActionMenu } from '@turystack/react-ui'

import type { UserActionsProps } from '@/features/platform/components/user-actions/user-actions.types'

export function UserActions({ onView, user }: UserActionsProps) {
  const tApp = useTranslations('app.actions')

  return (
    <ActionMenu
      actions={[
        {
          id: 'view',
          label: tApp('viewDetails'),
          leftSection: <EyeIcon size={16} />,
          onSelect: () => onView(user),
        },
      ]}
      ariaLabel={tApp('optionsOf', {
        name: user.name,
      })}
    />
  )
}
