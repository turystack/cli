import { useState } from 'react'
import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { Loaded, Modal, useUnsaved } from '@turystack/react-ui'

import {
  ApplicationReadFailure,
  permittedOutcomeOf,
  usePermissionReason,
} from '__SCOPE__/web-ui'
import { useGetOrganization } from '@/~sdk/organization/get-organization'
import type { OrganizationDialogProps } from '@/features/organization/components/organization-dialog/organization-dialog.types'
import { OrganizationForm } from '@/features/organization/components/organization-form/organization-form'

export function OrganizationDialog({
  onClose,
  open,
  organization: current,
}: OrganizationDialogProps) {
  const t = useTranslations('iam.organization')
  const [dirty, setDirty] = useState(false)
  const read = usePermissionReason([
    'console:organization.read',
  ])
  const query = useGetOrganization(
    {
      organization_id: current.organization_id,
    },
    {
      enabled: open && read.enabled,
    },
  )
  const organization = permittedOutcomeOf(
    read,
    useDataOutcome({
      query,
    }),
  )

  function close() {
    setDirty(false)
    onClose()
  }

  const [leave, UnsavedDialog] = useUnsaved({
    leaving: open,
    onProceed: close,
    unsaved: dirty,
  })

  // The dialog is held open by the switcher: a change of it is always a close.
  function handleOpenChange() {
    leave()
  }

  return (
    <>
      <Modal onChange={handleOpenChange} open={open}>
        <Modal.Header closable>
          <Modal.Header.Title>{t('editTitle')}</Modal.Header.Title>
          <Modal.Header.Description>
            {t('description')}
          </Modal.Header.Description>
        </Modal.Header>
        <Modal.Body>
          <Loaded
            errorSection={
              organization.status === 'error' ? (
                <ApplicationReadFailure
                  error={organization.error}
                  onRetry={organization.retry}
                />
              ) : undefined
            }
            outcome={organization}
            size="sm"
          >
            {(current) => (
              <OrganizationForm
                key={current.organization_id}
                onCancel={leave}
                onDirtyChange={setDirty}
                onSaved={close}
                organization={current}
              />
            )}
          </Loaded>
        </Modal.Body>
      </Modal>
      {UnsavedDialog()}
    </>
  )
}
