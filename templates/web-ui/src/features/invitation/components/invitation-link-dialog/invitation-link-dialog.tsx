// turystack:file-if invite_link
import { useTranslations } from 'use-intl'

import { Button, CopyButton, Flex, Modal } from '@turystack/react-ui'

import type { InvitationLinkDialogProps } from '@/features/invitation/components/invitation-link-dialog/invitation-link-dialog.types.js'

/** The link of an invitation just issued: the API answers it once, so here is where it is copied. */
export function InvitationLinkDialog({
  link,
  onClose,
}: InvitationLinkDialogProps) {
  const t = useTranslations('iam.invitations')

  return (
    <Modal
      onChange={onClose}
      open={link !== undefined}
    >
      <Modal.Header closable>
        <Modal.Header.Title>{t('linkTitle')}</Modal.Header.Title>
        <Modal.Header.Description>
          {t('linkDescription')}
        </Modal.Header.Description>
      </Modal.Header>
      <Modal.Body>
        {link === undefined ? null : (
          <Flex
            gap="sm"
            justify="end"
            wrap="wrap"
          >
            <CopyButton
              copiedLabel={t('linkCopied')}
              label={t('copyLink')}
              size="md"
              value={link}
              variant="outline"
            />
            <Button onClick={onClose}>{t('done')}</Button>
          </Flex>
        )}
      </Modal.Body>
    </Modal>
  )
}
