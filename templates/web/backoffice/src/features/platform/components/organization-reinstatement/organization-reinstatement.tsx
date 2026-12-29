import { useTranslations } from 'use-intl'

import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { Confirm, toast } from '@turystack/react-ui'

import type { OrganizationReinstatementProps } from './organization-reinstatement.types'
import { reportError } from '__SCOPE__/web-ui'
import { reinstateOrganization } from '@/~sdk/organization/reinstate-organization'

export function OrganizationReinstatement({
  onClose,
  open,
  organization,
}: OrganizationReinstatementProps) {
  const t = useTranslations('iam.organizations')
  const errorText = useErrorText()

  async function handleConfirm() {
    try {
      await reinstateOrganization.fetch({
        organization_id: organization.organization_id,
      })
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
      }

      throw new Error(errorText(error))
    }

    toast.success(
      t('reinstatedNotice', {
        name: organization.name,
      }),
    )
  }

  return (
    <Confirm
      confirmText={t('reinstate')}
      description={t('reinstateDescription')}
      onClose={onClose}
      onConfirm={handleConfirm}
      open={open}
      title={t('reinstateTitle', {
        name: organization.name,
      })}
    />
  )
}
