// turystack:file-if customer_by_team
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import { Modal, toast, useUnsaved } from '@turystack/react-ui'

import type { PlatformUser } from '@/~sdk/types/platform-user'
import type { UserCreateDialogProps } from '@/features/users/components/user-create-dialog/user-create-dialog.types'
import { UserCreateForm } from '@/features/users/components/user-create-form/user-create-form'

export function UserCreateDialog({ onClose, open }: UserCreateDialogProps) {
  const t = useTranslations('iam.people.newCustomer')
  const [userDirty, setUserDirty] = useState(false)

  function close() {
    setUserDirty(false)
    onClose()
  }

  const [leave, UnsavedDialog] = useUnsaved({
    leaving: open,
    onProceed: close,
    unsaved: userDirty,
  })

  // The overlay is held open by the address: a change of it is always a close.
  function handleOpenChange() {
    leave()
  }

  function handleCreated(user: PlatformUser) {
    close()
    toast.success(
      t('created', {
        name: user.name,
      }),
    )
  }

  return (
    <>
      <Modal onChange={handleOpenChange} open={open}>
        <Modal.Header closable>
          <Modal.Header.Title>{t('title')}</Modal.Header.Title>
          <Modal.Header.Description>
            {t('description')}
          </Modal.Header.Description>
        </Modal.Header>
        <Modal.Body>
          {open ? (
            <UserCreateForm
              onCancel={leave}
              onCreated={handleCreated}
              onDirtyChange={setUserDirty}
            />
          ) : null}
        </Modal.Body>
      </Modal>
      {UnsavedDialog()}
    </>
  )
}
