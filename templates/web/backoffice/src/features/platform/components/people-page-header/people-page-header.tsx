import { useTranslations } from 'use-intl'

import { PlusIcon, UsersIcon } from '@turystack/react-icons'
import { Button } from '@turystack/react-ui'

import type { PeoplePageHeaderProps } from '@/features/platform/components/people-page-header/people-page-header.types'
import { ROLES_TAB } from '@/features/platform/support/platform/platform.constants'
import { ApplicationPageHeader, usePermissionReason } from '__SCOPE__/web-ui'

export function PeoplePageHeader({ onCreateRole, tab }: PeoplePageHeaderProps) {
  const t = useTranslations('iam.customers')
  const tRoles = useTranslations('iam.roles')
  const createRole = usePermissionReason([
    'backoffice:role.create',
  ])

  const action =
    tab === ROLES_TAB ? (
      <Button
        disabledReason={createRole.reason}
        leftSection={<PlusIcon size={16} />}
        loading={createRole.loading}
        onClick={onCreateRole}
      >
        {tRoles('new')}
      </Button>
    ) : undefined

  return (
    <ApplicationPageHeader
      action={action}
      description={t('description')}
      icon={<UsersIcon size={16} />}
      title={t('title')}
    />
  )
}
