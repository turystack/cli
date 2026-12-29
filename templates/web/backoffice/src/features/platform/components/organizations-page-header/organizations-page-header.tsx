import { useTranslations } from 'use-intl'

// turystack:if company_invite_only
import { useDisclosure } from '@turystack/react-hooks'
import { Building2Icon, PlusIcon } from '@turystack/react-icons'
import { Button } from '@turystack/react-ui'
// turystack:else
import { Building2Icon } from '@turystack/react-icons'
// turystack:end

// turystack:if company_invite_only
import { ApplicationPageHeader, usePermissionReason } from '__SCOPE__/web-ui'
import { OrganizationOwnerSheet } from '@/features/platform/components/organization-owner-sheet/organization-owner-sheet'
// turystack:else
import { ApplicationPageHeader } from '__SCOPE__/web-ui'
// turystack:end

export function OrganizationsPageHeader() {
  const t = useTranslations('iam.organizations')

// turystack:if company_invite_only
  const creating = useDisclosure()
  const create = usePermissionReason([
    'backoffice:organization.create',
  ])

  return (
    <>
      <ApplicationPageHeader
        action={
          <Button
            disabledReason={create.reason}
            leftSection={<PlusIcon size={16} />}
            loading={create.loading}
            onClick={creating.on}
          >
            {t('new')}
          </Button>
        }
        description={t('description')}
        icon={<Building2Icon size={16} />}
        title={t('title')}
      />
      <OrganizationOwnerSheet onClose={creating.off} open={creating.value} />
    </>
  )
// turystack:else
  return (
    <ApplicationPageHeader
      description={t('description')}
      icon={<Building2Icon size={16} />}
      title={t('title')}
    />
  )
// turystack:end
}
