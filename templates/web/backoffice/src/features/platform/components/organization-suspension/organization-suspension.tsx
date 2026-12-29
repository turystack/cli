import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { ActionImpact, toast } from '@turystack/react-ui'

import type { OrganizationSuspensionProps } from './organization-suspension.types'
import { reportError } from '__SCOPE__/web-ui'
import { suspendOrganization } from '@/~sdk/organization/suspend-organization'

export function OrganizationSuspension({
  onClose,
  open,
  organization,
}: OrganizationSuspensionProps) {
  const t = useTranslations('iam.organizations')
  const errorText = useErrorText()
  // Whom it closes the organization to, read only while the dialog is open.
  const query = useQuery({
    ...suspendOrganization.impact({
      organization_id: organization.organization_id,
    }),
    enabled: open,
  })
  const impact = useDataOutcome({
    query,
  })

  function kindLabel(kind: string, count: number) {
    return kind === 'membership'
      ? t('suspensionReach', {
          count,
        })
      : t('suspensionOther', {
          count,
        })
  }

  function blockingLabel(code: string) {
    return errorText.reasonOf({
      allowed: false,
      reason: code,
    })
  }

  async function handleConfirm() {
    try {
      await suspendOrganization.fetch({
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
      t('suspendedNotice', {
        name: organization.name,
      }),
    )
  }

  return (
    <ActionImpact
      action="suspend"
      blockingLabel={blockingLabel}
      confirmProps={{
        variant: 'destructive',
      }}
      confirmText={t('suspend')}
      description={t('suspendDescription')}
      impact={impact}
      kindLabel={kindLabel}
      onClose={onClose}
      onConfirm={handleConfirm}
      open={open}
      title={t('suspendTitle', {
        name: organization.name,
      })}
    />
  )
}
