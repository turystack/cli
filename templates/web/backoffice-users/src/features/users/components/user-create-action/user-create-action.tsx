// turystack:file-if customer_by_team
import { useTranslations } from 'use-intl'

import { UserPlusIcon } from '@turystack/react-icons'
import { Button } from '@turystack/react-ui'

import { usePermissionReason } from '__SCOPE__/web-ui'
import type { UserCreateActionProps } from '@/features/users/components/user-create-action/user-create-action.types'

export function UserCreateAction({ onCreate }: UserCreateActionProps) {
  const t = useTranslations('iam.people.newCustomer')
  const create = usePermissionReason([
    'backoffice:user.create',
  ])

  return (
    <Button
      disabledReason={create.reason}
      leftSection={<UserPlusIcon size={16} />}
      loading={create.loading}
      onClick={onCreate}
    >
      {t('action')}
    </Button>
  )
}
