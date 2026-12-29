import { useDisclosure } from '@turystack/react-hooks'
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import {
  Alert,
  Avatar,
  Button,
  Confirm,
  Flex,
  Modal,
  toast,
  Uploader,
  useTuryMessages,
  useUnsaved,
} from '@turystack/react-ui'
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import type {
  UserAvatarDialogProps,
  UserAvatarSettingProps,
} from '@/features/account/components/user-avatar-setting/user-avatar-setting.types.js'
import { useUserAvatarFile } from '@/features/account/hooks/use-user-avatar-file/use-user-avatar-file.js'
import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import { initialsOf } from '@/support/initials-of/initials-of.js'
import { reportError } from '@/support/report-error/report-error.js'
import { ApplicationSettingRow } from '@/ui/application-setting-row/application-setting-row.js'

/**
 * The dialog that takes a new photo: it is sent as it is picked, shown as it
 * will look, and only the save puts it in the profile. A refusal of the API
 * stays in the dialog with its words; a failure nobody expected is also a
 * toast and a report. Leaving it with a photo picked asks first.
 */
function UserAvatarDialog({
  initials,
  onDismiss,
  onSaved,
  onUpdateProfile,
  upload,
}: UserAvatarDialogProps) {
  const t = useTranslations('iam.profile.photo')
  const { uploader: uploaderMessages } = useTuryMessages()
  const errorText = useErrorText()
  const { key, preview, uploader, uploading } = useUserAvatarFile(upload.send)
  const [refusal, setRefusal] = useState<string>()
  const [saving, setSaving] = useState(false)
  const missing = key === undefined ? t('required') : undefined

  const [leave, UnsavedDialog] = useUnsaved({
    leaving: true,
    onProceed: onDismiss,
    unsaved: uploader.items.length > 0,
  })

  function handleOpenChange(next: boolean) {
    if (!next) {
      leave()
    }
  }

  async function handleSave() {
    if (key === undefined) {
      return
    }

    setRefusal(undefined)
    setSaving(true)

    try {
      await onUpdateProfile({
        avatar_url: key,
      })
      onSaved()
    } catch (error) {
      const unexpected = isUnexpected(error)

      setSaving(false)

      if (unexpected) {
        reportError(error)
        toast.error(t('notSaved'), {
          description: errorText(error),
        })

        return
      }

      setRefusal(errorText(error))
    }
  }

  return (
    <>
      <Modal
        onChange={handleOpenChange}
        open
      >
        <Modal.Header closable>
          <Modal.Header.Title>{t('title')}</Modal.Header.Title>
          <Modal.Header.Description>{t('dialog')}</Modal.Header.Description>
        </Modal.Header>
        <Modal.Body>
          <Flex
            align="stretch"
            direction="column"
            gap="md"
          >
            {refusal === undefined ? null : (
              <Alert variant="destructive">
                <Alert.Description>{refusal}</Alert.Description>
              </Alert>
            )}
            {preview === undefined ? null : (
              <Flex justify="center">
                <Avatar
                  alt={t('preview')}
                  size="lg"
                  src={preview}
                >
                  {initials}
                </Avatar>
              </Flex>
            )}
            <Uploader
              accept={upload.accept}
              maxFiles={1}
              maxSize={upload.maxSize}
              {...uploader}
            />
            <Flex
              gap="sm"
              justify="end"
              wrap="wrap"
            >
              <Button
                onClick={leave}
                variant="ghost"
              >
                {t('cancel')}
              </Button>
              <Button
                disabledReason={
                  uploading ? uploaderMessages.waitForUploads : missing
                }
                loading={saving}
                onClick={handleSave}
              >
                {t('submit')}
              </Button>
            </Flex>
          </Flex>
        </Modal.Body>
      </Modal>
      {UnsavedDialog()}
    </>
  )
}

/**
 * The photo row of the profile: the photo — the initials where there is none
 * — with the way to send one, to change it and to remove it.
 */
export function UserAvatarSetting({
  audience,
  onUpdateProfile,
  upload,
  user,
}: UserAvatarSettingProps) {
  const t = useTranslations('iam.profile')
  const errorText = useErrorText()
  const dialog = useDisclosure()
  const removal = useDisclosure()
  const change = usePermissionReason([
    `${audience}:profile.update`,
  ])
  const hasPhoto = user.avatar_url !== null
  const initials = initialsOf(user.name)

  function handleSaved() {
    dialog.off()
    toast.success(t('photo.saved'))
  }

  async function handleConfirmRemoval() {
    try {
      await onUpdateProfile({
        avatar_url: null,
      })
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
      }

      throw new Error(errorText(error))
    }

    toast.success(t('photo.removed'))
  }

  return (
    <>
      <ApplicationSettingRow
        action={
          <Flex gap="sm">
            {hasPhoto ? (
              <Button
                ariaLabel={t('photo.removeLabel')}
                disabledReason={change.reason}
                loading={change.loading}
                onClick={removal.on}
                size="sm"
                variant="ghost"
              >
                {t('photo.remove')}
              </Button>
            ) : null}
            <Button
              ariaLabel={
                hasPhoto
                  ? t('details.changeOf', {
                      field: t('photo.label'),
                    })
                  : t('photo.sendLabel')
              }
              disabledReason={change.reason}
              loading={change.loading}
              onClick={dialog.on}
              size="sm"
              variant="outline"
            >
              {hasPhoto ? t('details.change') : t('photo.send')}
            </Button>
          </Flex>
        }
        icon={
          <Avatar
            decorative
            size="lg"
            src={user.avatar_url}
          >
            {initials}
          </Avatar>
        }
        label={t('photo.label')}
      />
      {dialog.value ? (
        <UserAvatarDialog
          initials={initials}
          onDismiss={dialog.off}
          onSaved={handleSaved}
          onUpdateProfile={onUpdateProfile}
          upload={upload}
        />
      ) : null}
      <Confirm
        confirmProps={{
          variant: 'destructive',
        }}
        confirmText={t('photo.remove')}
        description={t('photo.removeDescription')}
        onClose={removal.off}
        onConfirm={handleConfirmRemoval}
        open={removal.value}
        title={t('photo.removeTitle')}
      />
    </>
  )
}
