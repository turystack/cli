import { PersonNameSchema } from '@turystack/fields'
import { useDisclosure } from '@turystack/react-hooks'
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { UserIcon } from '@turystack/react-icons'
import {
  Alert,
  Button,
  Flex,
  Form,
  Input,
  Modal,
  toast,
  useUnsaved,
} from '@turystack/react-ui'
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'

import type {
  UserNameDialogProps,
  UserNameSettingProps,
} from '@/features/account/components/user-name-setting/user-name-setting.types.js'
import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import { reportError } from '@/support/report-error/report-error.js'
import { ApplicationSettingRow } from '@/ui/application-setting-row/application-setting-row.js'

/**
 * The field's rules are the API's own: the contract builds the name from
 * this same schema of `@turystack/fields`, so what passes here passes there.
 */
const userNameSchema = PersonNameSchema()

type UserNameValues = {
  name: string
}

function validateUserName(name: string): boolean {
  return userNameSchema.safeParse(name).success
}

/**
 * The dialog that changes the name, and nothing else: the name the profile
 * holds, ready to edit. A refusal of the API stays in the dialog with its
 * words; a failure nobody expected is also a toast and a report. Leaving it
 * with something typed asks first.
 */
function UserNameDialog({
  onDismiss,
  onSaved,
  onUpdateProfile,
  open,
  profileName,
}: UserNameDialogProps) {
  const t = useTranslations('iam.profile.name')
  const errorText = useErrorText()
  const form = useForm<UserNameValues>({
    defaultValues: {
      name: profileName,
    },
  })
  const { errors } = form.formState

  function close() {
    form.reset({
      name: profileName,
    })
    onDismiss()
  }

  const [leave, UnsavedDialog] = useUnsaved({
    leaving: open,
    onProceed: close,
    unsaved: form.formState.isDirty,
  })

  function handleOpenChange(next: boolean) {
    if (!next) {
      leave()
    }
  }

  async function onSubmit(values: UserNameValues) {
    const parsed = userNameSchema.parse(values.name)

    if (parsed === profileName) {
      close()

      return
    }

    try {
      await onUpdateProfile({
        name: parsed,
      })
      form.reset({
        name: parsed,
      })
      onSaved()
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
        toast.error(t('notSaved'), {
          description: errorText(error),
        })

        return
      }

      form.setError('root', {
        message: errorText(error),
        type: 'server',
      })
    }
  }

  return (
    <>
      <Modal
        onChange={handleOpenChange}
        open={open}
      >
        <Modal.Header closable>
          <Modal.Header.Title>{t('title')}</Modal.Header.Title>
          <Modal.Header.Description>{t('dialog')}</Modal.Header.Description>
        </Modal.Header>
        <Modal.Body>
          <Flex
            direction="column"
            gap="md"
          >
            {errors.root ? (
              <Alert variant="destructive">
                <Alert.Description>{errors.root.message}</Alert.Description>
              </Alert>
            ) : null}
            <Form onSubmit={form.handleSubmit(onSubmit)}>
              <Form.Field
                error={errors.name ? t('invalid') : undefined}
                label={t('label')}
              >
                <Controller
                  control={form.control}
                  name="name"
                  rules={{
                    validate: validateUserName,
                  }}
                  render={({ field }) => (
                    <Input
                      autoComplete="name"
                      name={field.name}
                      onBlur={field.onBlur}
                      onChange={(next) => field.onChange(next ?? '')}
                      placeholder={t('placeholder')}
                      value={field.value}
                    />
                  )}
                />
              </Form.Field>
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
                  loading={form.formState.isSubmitting}
                  type="submit"
                >
                  {t('submit')}
                </Button>
              </Flex>
            </Form>
          </Flex>
        </Modal.Body>
      </Modal>
      {UnsavedDialog()}
    </>
  )
}

/**
 * The name row of the profile: the mark, the name the profile holds, and on
 * the right the "Change" that opens the dialog editing the name alone.
 */
export function UserNameSetting({
  audience,
  onUpdateProfile,
  profileName,
}: UserNameSettingProps) {
  const t = useTranslations('iam.profile')
  const dialog = useDisclosure()
  const change = usePermissionReason([
    `${audience}:profile.update`,
  ])

  function handleSaved() {
    dialog.off()
    toast.success(t('name.saved'))
  }

  return (
    <>
      <ApplicationSettingRow
        action={
          <Button
            ariaLabel={t('details.changeOf', {
              field: t('name.label'),
            })}
            disabledReason={change.reason}
            loading={change.loading}
            onClick={dialog.on}
            size="sm"
            variant="outline"
          >
            {t('details.change')}
          </Button>
        }
        description={profileName}
        icon={<UserIcon size={16} />}
        label={t('name.label')}
      />
      <UserNameDialog
        onDismiss={dialog.off}
        onSaved={handleSaved}
        onUpdateProfile={onUpdateProfile}
        open={dialog.value}
        profileName={profileName}
      />
    </>
  )
}
