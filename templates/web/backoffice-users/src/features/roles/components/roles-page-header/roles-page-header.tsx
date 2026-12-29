import { useTranslations } from 'use-intl'

import { PlusIcon, ShieldIcon } from '@turystack/react-icons'
import { Button } from '@turystack/react-ui'

import { ApplicationPageHeader, usePermissionReason } from '__SCOPE__/web-ui'
import type { RolesPageHeaderProps } from '@/features/roles/components/roles-page-header/roles-page-header.types'

export function RolesPageHeader({ onCreate }: RolesPageHeaderProps) {
  const t = useTranslations('iam.roles')
  const create = usePermissionReason([
    'backoffice:role.create',
  ])

  return (
    <ApplicationPageHeader
      action={
        <Button
          disabledReason={create.reason}
          leftSection={<PlusIcon size={16} />}
          loading={create.loading}
          onClick={onCreate}
        >
          {t('new')}
        </Button>
      }
      description={t('description')}
      icon={<ShieldIcon size={16} />}
      title={t('title')}
    />
  )
}
