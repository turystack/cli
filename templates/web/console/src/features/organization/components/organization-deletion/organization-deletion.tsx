import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { ActionImpact, toast } from '@turystack/react-ui'

import { reportError } from '__SCOPE__/web-ui'
import { deleteOrganization } from '@/~sdk/organization/delete-organization'
import type { OrganizationDeletionProps } from '@/features/organization/components/organization-deletion/organization-deletion.types'

export function OrganizationDeletion({
  onClose,
  open,
  organization,
}: OrganizationDeletionProps) {
  const t = useTranslations('iam.organization')
  const errorText = useErrorText()
  const query = useQuery({
    ...deleteOrganization.impact({
      organization_id: organization.organization_id,
    }),
    enabled: open,
  })
  const impact = useDataOutcome({
    // What deleting the organization reaches, read only while the dialog is open.
    query,
    select: (read) => ({
      ...read,
      notice:
        read.notice === null
          ? null
          : (errorText.reasonOf({
              allowed: false,
              reason: read.notice,
            }) ?? null),
    }),
  })

  function kindLabel(kind: string, count: number) {
    switch (kind) {
      case 'membership':
        return t('kinds.membership', {
          count,
        })
      // turystack:if workspaces
      case 'workspace':
        return t('kinds.workspace', {
          count,
        })
      // turystack:end
      case 'invitation':
        return t('kinds.invitation', {
          count,
        })
      default:
        return t('kinds.other', {
          count,
        })
    }
  }

  function blockingLabel(code: string) {
    return errorText.reasonOf({
      allowed: false,
      reason: code,
    })
  }

  async function handleConfirmDelete() {
    try {
      await deleteOrganization.fetch({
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
      t('deleted', {
        name: organization.name,
      }),
    )
  }

  return (
    <ActionImpact
      action="delete"
      blockingLabel={blockingLabel}
      confirmProps={{
        variant: 'destructive',
      }}
      confirmText={t('delete')}
      description={t('deleteDescription')}
      impact={impact}
      kindLabel={kindLabel}
      onClose={onClose}
      onConfirm={handleConfirmDelete}
      open={open}
      title={t('deleteTitle', {
        name: organization.name,
      })}
    />
  )
}
