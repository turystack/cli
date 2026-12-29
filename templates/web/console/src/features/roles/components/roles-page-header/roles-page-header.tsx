import { useTranslations } from 'use-intl'

import { PlusIcon, ShieldIcon } from '@turystack/react-icons'
import { Button } from '@turystack/react-ui'

import {
  ApplicationPageHeader,
  // turystack:if !workspaces
  usePermissionReason,
  // turystack:end
} from '__SCOPE__/web-ui'
import type { RolesPageHeaderProps } from '@/features/roles/components/roles-page-header/roles-page-header.types'
// turystack:if workspaces
import { useOrganizationProtected } from '@/hooks/use-organization-protected/use-organization-protected'
// turystack:end

export function RolesPageHeader({ onCreate }: RolesPageHeaderProps) {
  const t = useTranslations('iam.roles')
  // turystack:if workspaces
  const create = useOrganizationProtected([
  // turystack:else
  const create = usePermissionReason([
  // turystack:end
    'console:role.create',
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
