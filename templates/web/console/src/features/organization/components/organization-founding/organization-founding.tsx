// turystack:file-if !company_invite_only
import { useTranslations } from 'use-intl'

import { useDisclosure } from '@turystack/react-hooks'
import { PlusIcon } from '@turystack/react-icons'
import { Button } from '@turystack/react-ui'

import { usePermissionReason } from '__SCOPE__/web-ui'
import type { OwnOrganization } from '@/~sdk/types/own-organization'
import { OrganizationCreation } from '@/features/organization/components/organization-creation/organization-creation'
import { useOrganizationSessionSwitch } from '@/features/organization/hooks/use-organization-session-switch/use-organization-session-switch'

export function OrganizationFounding() {
  const t = useTranslations('iam.organization')
  const move = useOrganizationSessionSwitch()
  const founding = useDisclosure()
  const create = usePermissionReason([
    'console:organization.create',
  ])

  // A new organization is entered at once: the session moves into it.
  function handleCreated(created: OwnOrganization) {
    return move(
      {
        organization_id: created.organization_id,
      },
      created.name,
    )
  }

  return (
    <>
      <Button
        disabledReason={create.reason}
        leftSection={<PlusIcon size={16} />}
        onClick={founding.on}
        size="sm"
        variant="outline"
      >
        {t('create')}
      </Button>
      <OrganizationCreation
        onClose={founding.off}
        onCreated={handleCreated}
        open={founding.value}
      />
    </>
  )
}
