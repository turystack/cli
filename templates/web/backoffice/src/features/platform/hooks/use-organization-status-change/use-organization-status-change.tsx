import { useTranslations } from 'use-intl'

import { useDisclosure } from '@turystack/react-hooks'
import { useErrorText } from '@turystack/react-i18n'

import { usePermissionReason } from '__SCOPE__/web-ui'
import type { PlatformOrganization } from '@/~sdk/types/platform-organization'
import { OrganizationReinstatement } from '@/features/platform/components/organization-reinstatement/organization-reinstatement'
import { OrganizationSuspension } from '@/features/platform/components/organization-suspension/organization-suspension'

// The one status change the organization is open to: suspended while it is active, reopened while it is suspended. Both dialogs stay mounted, so the one that confirmed closes by itself when the status turns.
export function useOrganizationStatusChange(
  organization: PlatformOrganization,
) {
  const t = useTranslations('iam.organizations')
  const errorText = useErrorText()
  const suspending = useDisclosure()
  const reinstating = useDisclosure()
  const suspended = organization.status === 'suspended'
  const access = usePermissionReason([
    suspended
      ? 'backoffice:organization.reinstate'
      : 'backoffice:organization.suspend',
  ])
  const verdict = suspended
    ? organization.can.reinstate
    : organization.can.suspend

  return {
    dialogs: (
      <>
        <OrganizationSuspension
          onClose={suspending.off}
          open={suspending.value}
          organization={organization}
        />
        <OrganizationReinstatement
          onClose={reinstating.off}
          open={reinstating.value}
          organization={organization}
        />
      </>
    ),
    label: suspended ? t('reinstate') : t('suspend'),
    onSelect: suspended ? reinstating.on : suspending.on,
    reason: access.reason ?? errorText.reasonOf(verdict),
    suspended,
    verdict,
  }
}
