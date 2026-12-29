// turystack:file-if workspaces
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { Loaded, Modal, toast, useUnsaved } from '@turystack/react-ui'

import {
  ApplicationReadFailure,
  permittedOutcomeOf,
  usePermissionReason,
} from '__SCOPE__/web-ui'
import type { Workspace } from '@/~sdk/types/workspace'
import { getWorkspace, useGetWorkspace } from '@/~sdk/workspace/get-workspace'
import type { WorkspaceDialogProps } from '@/features/workspaces/components/workspace-dialog/workspace-dialog.types'
import { WorkspaceForm } from '@/features/workspaces/components/workspace-form/workspace-form'
import { NEW_WORKSPACE } from '@/features/workspaces/support/workspaces/workspaces.constants'

export function WorkspaceDialog({
  onClose,
  openedWorkspaceId,
}: WorkspaceDialogProps) {
  const t = useTranslations('iam.workspaces')
  const queryClient = useQueryClient()
  const creating = openedWorkspaceId === NEW_WORKSPACE
  const read = usePermissionReason([
    'console:workspace.read',
  ])
  const query = useGetWorkspace(
    {
      workspace_id: creating ? undefined : openedWorkspaceId,
    },
    {
      enabled: read.enabled,
    },
  )
  const renaming = permittedOutcomeOf(
    read,
    useDataOutcome({
      query,
    }),
  )
  const [dirty, setDirty] = useState(false)

  function close() {
    setDirty(false)
    onClose()
  }

  const [leave, UnsavedDialog] = useUnsaved({
    leaving: openedWorkspaceId !== undefined,
    onProceed: close,
    unsaved: dirty,
  })

  // The overlay is held open by the address: a change of it is always a close.
  function handleOpenChange() {
    leave()
  }

  function handleSaved(saved: Workspace) {
    if (!creating) {
      queryClient.setQueryData(
        getWorkspace.key({
          workspace_id: saved.workspace_id,
        }),
        saved,
      )
    }

    toast.success(
      t('saved', {
        name: saved.name,
      }),
    )
    close()
  }

  return (
    <>
      <Modal onChange={handleOpenChange} open={openedWorkspaceId !== undefined}>
        <Modal.Header closable>
          <Modal.Header.Title>
            {creating ? t('newTitle') : t('renameTitle')}
          </Modal.Header.Title>
          {creating ? (
            <Modal.Header.Description>
              {t('newDescription')}
            </Modal.Header.Description>
          ) : null}
        </Modal.Header>
        <Modal.Body>
          {creating ? (
            <WorkspaceForm
              mode="create"
              onCancel={leave}
              onDirtyChange={setDirty}
              onSaved={handleSaved}
            />
          ) : (
            <Loaded
              errorSection={
                renaming.status === 'error' ? (
                  <ApplicationReadFailure
                    error={renaming.error}
                    onRetry={renaming.retry}
                  />
                ) : undefined
              }
              outcome={renaming}
              size="sm"
            >
              {(current) => (
                <WorkspaceForm
                  key={current.workspace_id}
                  mode="rename"
                  onCancel={leave}
                  onDirtyChange={setDirty}
                  onSaved={handleSaved}
                  workspace={current}
                />
              )}
            </Loaded>
          )}
        </Modal.Body>
      </Modal>
      {UnsavedDialog()}
    </>
  )
}
