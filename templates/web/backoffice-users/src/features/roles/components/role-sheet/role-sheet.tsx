import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { Loaded, Sheet, toast, useUnsaved } from '@turystack/react-ui'

import {
  ApplicationReadFailure,
  permittedOutcomeOf,
  usePermissionReason,
  // turystack:if !localized_content
  useRoleText,
  // turystack:end
} from '__SCOPE__/web-ui'
import { getRole, useGetRole } from '@/~sdk/role/get-role'
// turystack:if localized_content
import type { PlatformRoleDetail } from '@/~sdk/types/platform-role-detail'
// turystack:else
import type { PlatformRole } from '@/~sdk/types/platform-role'
// turystack:end
import { RoleDetails } from '@/features/roles/components/role-details/role-details'
import { RoleForm } from '@/features/roles/components/role-form/role-form'
import type { RoleSheetProps } from '@/features/roles/components/role-sheet/role-sheet.types'
import { NEW_ROLE } from '@/features/roles/support/roles/roles.constants'
import { isActionOffered } from '@/support/action-offer/action-offer'

export function RoleSheet({ editing, onClose, openedRoleId }: RoleSheetProps) {
  const t = useTranslations('iam.roles')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end
  const queryClient = useQueryClient()
  const creating = openedRoleId === NEW_ROLE
  const read = usePermissionReason([
    'backoffice:role.read',
  ])
  const query = useGetRole(
    {
      role_id: creating ? undefined : openedRoleId,
    },
    {
      enabled: read.enabled,
    },
  )
  const outcome = permittedOutcomeOf(
    read,
    useDataOutcome({
      query,
    }),
  )
  const open = openedRoleId !== undefined
  // An address asking to edit a role its state closes shows the role instead.
  const closed =
    outcome.status === 'success' && !isActionOffered(outcome.data.can.update)
  const viewing = !creating && (!editing || closed)
  const [dirty, setDirty] = useState(false)

  function close() {
    setDirty(false)
    onClose()
  }

  const [leave, UnsavedDialog] = useUnsaved({
    leaving: open,
    onProceed: close,
    unsaved: dirty,
  })

  function handleOpenChange() {
    leave()
  }

  // turystack:if localized_content
  function handleSaved(role: PlatformRoleDetail) {
  // turystack:else
  function handleSaved(role: PlatformRole) {
  // turystack:end
    queryClient.setQueryData(
      getRole.key({
        role_id: role.role_id,
      }),
      role,
    )
    toast.success(
      t('saved', {
        // turystack:if localized_content
        name: role.name,
        // turystack:else
        name: nameOf(role),
        // turystack:end
      }),
    )
    close()
  }

  return (
    <>
      <Sheet onChange={handleOpenChange} open={open} size="md">
        <Sheet.Header bordered closable>
          <Sheet.Header.Title>
            {creating
              ? t('newTitle')
              : viewing
                ? t('detailTitle')
                : t('editTitle')}
          </Sheet.Header.Title>
          <Sheet.Header.Description>
            {viewing ? t('detailDescription') : t('sheetDescription')}
          </Sheet.Header.Description>
        </Sheet.Header>
        <Sheet.Body>
          {creating ? (
            <RoleForm
              mode="create"
              onCancel={leave}
              onDirtyChange={setDirty}
              onSaved={handleSaved}
            />
          ) : (
            <Loaded
              errorSection={
                outcome.status === 'error' ? (
                  <ApplicationReadFailure
                    error={outcome.error}
                    onRetry={outcome.retry}
                  />
                ) : undefined
              }
              outcome={outcome}
              size="sm"
            >
              {(role) =>
                viewing ? (
                  <RoleDetails role={role} />
                ) : (
                  <RoleForm
                    key={role.role_id}
                    mode="edit"
                    onCancel={leave}
                    onDirtyChange={setDirty}
                    onSaved={handleSaved}
                    role={role}
                  />
                )
              }
            </Loaded>
          )}
        </Sheet.Body>
      </Sheet>
      {UnsavedDialog()}
    </>
  )
}
