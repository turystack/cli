// turystack:file-if company_invite_only
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import { Sheet, toast, useUnsaved } from '@turystack/react-ui'

// turystack:if invite_to_email && invite_to_phone && invite_link
import { contactOfInvitation, InvitationLinkDialog } from '__SCOPE__/web-ui'
// turystack:end
// turystack:if invite_to_email && invite_to_phone && !invite_link
import { contactOfInvitation } from '__SCOPE__/web-ui'
// turystack:end
// turystack:if invite_link && !invite_to_email || invite_link && !invite_to_phone
import { InvitationLinkDialog } from '__SCOPE__/web-ui'
// turystack:end
import { OrganizationOwnerForm } from '@/features/platform/components/organization-owner-form/organization-owner-form'
import type { OwnerInvitation } from '@/features/platform/components/organization-owner-form/organization-owner-form.types'
import type { OrganizationOwnerSheetProps } from '@/features/platform/components/organization-owner-sheet/organization-owner-sheet.types'

export function OrganizationOwnerSheet({
  onClose,
  open,
  organization,
}: OrganizationOwnerSheetProps) {
  const t = useTranslations('iam.organizations')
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

  // The overlay only opens from its button: a change of it is always a close.
  function handleOpenChange() {
    leave()
  }

  function handleInvited(invitation: OwnerInvitation) {
    close()
// turystack:if invite_link
    setLink(invitation.link)
// turystack:end
    toast.success(
      t(organization ? 'ownerInvited' : 'createdNotice', {
        contact: __INVITATION_CONTACT__,
      }),
    )
  }
// turystack:if invite_link

  function handleDone() {
    setLink(undefined)
  }
// turystack:end

  return (
    <>
      <Sheet onChange={handleOpenChange} open={open} size="md">
        <Sheet.Header bordered closable>
          <Sheet.Header.Title>
            {organization ? t('inviteFirstOwner') : t('new')}
          </Sheet.Header.Title>
          <Sheet.Header.Description>
            {organization
              ? t('inviteFirstOwnerDescription')
              : t('newDescription')}
          </Sheet.Header.Description>
        </Sheet.Header>
        <Sheet.Body>
          {open ? (
            <OrganizationOwnerForm
              onCancel={leave}
              onDirtyChange={setDirty}
              onInvited={handleInvited}
              organization={organization}
            />
          ) : null}
        </Sheet.Body>
      </Sheet>
{/* turystack:if invite_link */}
      <InvitationLinkDialog link={link} onClose={handleDone} />
{/* turystack:end */}
      {UnsavedDialog()}
    </>
  )
}
