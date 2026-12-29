// turystack:file-if !company_invite_only
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import { Modal, useUnsaved } from '@turystack/react-ui'

import { OrganizationCreateForm } from '@/features/organization/components/organization-create-form/organization-create-form'
import type { OrganizationCreationProps } from '@/features/organization/components/organization-creation/organization-creation.types'

export function OrganizationCreation({
  onClose,
  onCreated,
  open,
}: OrganizationCreationProps) {
  const t = useTranslations('iam.organization')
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

  // The dialog is held open by the switcher: a change of it is always a close.
  function handleOpenChange() {
    leave()
  }

  async function handleCreated(
    organization: Parameters<OrganizationCreationProps['onCreated']>[0],
  ) {
    close()
    await onCreated(organization)
  }

  return (
    <>
      <Modal
        onChange={handleOpenChange}
        open={open}
      >
        <Modal.Header closable>
          <Modal.Header.Title>{t('newTitle')}</Modal.Header.Title>
          <Modal.Header.Description>{t('newDescription')}</Modal.Header.Description>
        </Modal.Header>
        <Modal.Body>
          <OrganizationCreateForm
            onCancel={leave}
            onCreated={handleCreated}
            onDirtyChange={setDirty}
          />
        </Modal.Body>
      </Modal>
      {UnsavedDialog()}
    </>
  )
}
