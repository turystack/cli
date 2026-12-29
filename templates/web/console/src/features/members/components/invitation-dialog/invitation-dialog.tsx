import { useState } from 'react'
import { useTranslations } from 'use-intl'

// turystack:if invite_email || invite_whatsapp
import { Modal, toast, useUnsaved } from '@turystack/react-ui'
// turystack:else
import { Modal, useUnsaved } from '@turystack/react-ui'
// turystack:end

// turystack:if invite_to_email && invite_to_phone && invite_link
import { contactOfInvitation, InvitationLinkDialog } from '__SCOPE__/web-ui'
// turystack:end
// turystack:if invite_to_email && invite_to_phone && !invite_link
import { contactOfInvitation } from '__SCOPE__/web-ui'
// turystack:end
// turystack:if invite_link && !invite_to_email || invite_link && !invite_to_phone
import { InvitationLinkDialog } from '__SCOPE__/web-ui'
// turystack:end
// turystack:if invite_link
import type { IssuedInvitation } from '@/~sdk/types/issued-invitation'
// turystack:else
import type { Invitation } from '@/~sdk/types/invitation'
// turystack:end
import type { InvitationDialogProps } from '@/features/members/components/invitation-dialog/invitation-dialog.types'
import { InvitationForm } from '@/features/members/components/invitation-form/invitation-form'

export function InvitationDialog({ onClose, open }: InvitationDialogProps) {
  const t = useTranslations('iam.invitations')
  const [dirty, setDirty] = useState(false)
// turystack:if invite_link
  const [link, setLink] = useState<string>()
// turystack:end

  function close() {
    setDirty(false)
    onClose()
  }

  const [leave, UnsavedDialog] = useUnsaved({
    leaving: open,
    onProceed: close,
    unsaved: dirty,
  })

  // The overlay is held open by the address: a change of it is always a close.
  function handleOpenChange() {
    leave()
  }

// turystack:if invite_link
  function handleInvited(invitation: IssuedInvitation) {
// turystack:else
  function handleInvited(invitation: Invitation) {
// turystack:end
    close()
// turystack:if invite_link
    setLink(invitation.link)
// turystack:end
// turystack:if invite_email || invite_whatsapp
    toast.success(
      t('invited', {
        contact: __INVITATION_CONTACT__,
      }),
    )
// turystack:end
  }
// turystack:if invite_link

  function handleDone() {
    setLink(undefined)
  }
// turystack:end

  return (
    <>
      <Modal onChange={handleOpenChange} open={open}>
        <Modal.Header closable>
          <Modal.Header.Title>{t('inviteTitle')}</Modal.Header.Title>
          <Modal.Header.Description>
            {t('inviteDescription')}
          </Modal.Header.Description>
        </Modal.Header>
        <Modal.Body>
          {open ? (
            <InvitationForm
              onCancel={leave}
              onDirtyChange={setDirty}
              onInvited={handleInvited}
            />
          ) : null}
        </Modal.Body>
      </Modal>
{/* turystack:if invite_link */}
      <InvitationLinkDialog link={link} onClose={handleDone} />
{/* turystack:end */}
      {UnsavedDialog()}
    </>
  )
}
