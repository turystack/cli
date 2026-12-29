// turystack:file-if workspaces
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { ActionImpact, toast } from '@turystack/react-ui'

import { reportError } from '__SCOPE__/web-ui'
import { deleteWorkspace } from '@/~sdk/workspace/delete-workspace'
import type { WorkspaceDeletionProps } from '@/features/workspaces/components/workspace-deletion/workspace-deletion.types'

export function WorkspaceDeletion({
  onClose,
  open,
  workspace,
}: WorkspaceDeletionProps) {
  const t = useTranslations('iam.workspaces')
  const errorText = useErrorText()
  const query = useQuery({
    ...deleteWorkspace.impact({
      workspace_id: workspace.workspace_id,
    }),
    enabled: open,
  })
  const impact = useDataOutcome({
    // What deleting the workspace reaches, read only while the dialog is open.
    query,
    // The notice is a catalogue code: the dialog shows it in words.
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
      await deleteWorkspace.fetch({
        workspace_id: workspace.workspace_id,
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
        name: workspace.name,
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
        name: workspace.name,
      })}
    />
  )
}
