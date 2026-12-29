// turystack:file-if sign_in_password
import { PasswordSchema } from '@turystack/fields'
import { useDisclosure } from '@turystack/react-hooks'
import {
  apiExceptionOf,
  isUnexpected,
  useErrorText,
} from '@turystack/react-i18n'
import { KeyRoundIcon } from '@turystack/react-icons'
import {
  Alert,
  Button,
  Flex,
  Form,
  Modal,
  PasswordInput,
  toast,
  useUnsaved,
} from '@turystack/react-ui'
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'

import type {
  UserPasswordDialogProps,
  UserPasswordSettingProps,
} from '@/features/account/components/user-password-setting/user-password-setting.types.js'
import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import type { UserPasswordChange } from '@/register.js'
import { reportError } from '@/support/report-error/report-error.js'
import { ApplicationSettingRow } from '@/ui/application-setting-row/application-setting-row.js'

/** A password shows as dots, so its example is the dots it will show. */
const PASSWORD_PLACEHOLDER = '••••••••••'

/**
 * The new password follows the API's rules: the contract builds it from this
 * same schema of `@turystack/fields`. The form alone has the confirmation,
 * and keeps an empty current password for an account that has none.
 */
const userPasswordSchema = PasswordSchema()

type UserPasswordValues = {
  confirmation: string
  current_password: string
  password: string
}

function validateUserPassword(password: string): boolean {
  return userPasswordSchema.safeParse(password).success
}

const EMPTY: UserPasswordValues = {
  confirmation: '',
  current_password: '',
  password: '',
}

/** What the API takes: no current password when the account has none. */
export function userPasswordChangeOf(
  values: UserPasswordValues,
): UserPasswordChange {
  return values.current_password === ''
    ? {
        password: values.password,
      }
    : {
        current_password: values.current_password,
        password: values.password,
      }
}

/**
 * The dialog that changes the password — or sets the first one, asking no
 * current password, when the account has none. Leaving it with
 * something typed asks first (FRM, the unsaved guard).
 */
function UserPasswordDialog({
  hasPassword,
  onChangePassword,
  onDismiss,
  onSaved,
  open,
}: UserPasswordDialogProps) {
  const t = useTranslations('iam.security.password')
  const errorText = useErrorText()
  const form = useForm<UserPasswordValues>({
    defaultValues: EMPTY,
  })

  function confirms(confirmation: string): boolean {
    return confirmation === form.getValues('password')
  }
  const { errors } = form.formState

  function close() {
    form.reset(EMPTY)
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

  async function onSubmit(values: UserPasswordValues) {
    try {
      await onChangePassword(userPasswordChangeOf(values))
      form.reset(EMPTY)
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

      const currentPasswordIncorrect =
        apiExceptionOf(error)?.code === 'iam.current_password_incorrect'
      const field = currentPasswordIncorrect ? 'current_password' : 'root'

      form.setError(field, {
        message: errorText(error),
        type: 'server',
      })
    }
  }

  function passwordError(): string | undefined {
    const error = errors.password

    if (!error) {
      return undefined
    }

    return error.type === 'server' ? error.message : t('hint')
  }

  return (
    <>
      <Modal
        onChange={handleOpenChange}
        open={open}
      >
        <Modal.Header closable>
          <Modal.Header.Title>
            {hasPassword ? t('title') : t('setTitle')}
          </Modal.Header.Title>
          <Modal.Header.Description>
            {hasPassword ? t('dialog') : t('setDialog')}
          </Modal.Header.Description>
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
              {hasPassword ? (
                <Form.Field
                  error={errors.current_password?.message}
                  label={t('current')}
                >
                  <Controller
                    control={form.control}
                    name="current_password"
                    render={({ field }) => (
                      <PasswordInput
                        autoComplete="current-password"
                        name={field.name}
                        onBlur={field.onBlur}
                        onChange={field.onChange}
                        placeholder={PASSWORD_PLACEHOLDER}
                        value={field.value}
                      />
                    )}
                  />
                </Form.Field>
              ) : null}
              <Form.Field
                error={passwordError()}
                label={t('new')}
              >
                <Controller
                  control={form.control}
                  name="password"
                  rules={{
                    validate: validateUserPassword,
                  }}
                  render={({ field }) => (
                    <PasswordInput
                      autoComplete="new-password"
                      name={field.name}
                      onBlur={field.onBlur}
                      onChange={field.onChange}
                      placeholder={PASSWORD_PLACEHOLDER}
                      showStrength
                      value={field.value}
                    />
                  )}
                />
              </Form.Field>
              <Form.Field
                error={errors.confirmation ? t('mismatch') : undefined}
                label={t('confirmation')}
              >
                <Controller
                  control={form.control}
                  name="confirmation"
                  rules={{
                    validate: confirms,
                  }}
                  render={({ field }) => (
                    <PasswordInput
                      autoComplete="new-password"
                      name={field.name}
                      onBlur={field.onBlur}
                      onChange={field.onChange}
                      placeholder={PASSWORD_PLACEHOLDER}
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
                  {hasPassword ? t('submit') : t('set')}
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
 * The password row of the person's security, and the dialog that changes it
 * — or sets the first one. A change signs every other session out at the
 * API, so the app reads the sessions again once it lands, and the profile
 * too: an account that had no password has one now.
 */
export function UserPasswordSetting({
  audience,
  hasPassword,
  onChangePassword,
}: UserPasswordSettingProps) {
  const t = useTranslations('iam.security.password')
  const dialog = useDisclosure()
  const change = usePermissionReason([
    `${audience}:profile.change_password`,
  ])

  function handleSaved() {
    dialog.off()
    toast.success(hasPassword ? t('saved') : t('setSaved'))
  }

  return (
    <>
      <ApplicationSettingRow
        action={
          <Button
            disabledReason={change.reason}
            loading={change.loading}
            onClick={dialog.on}
            size="sm"
            variant="outline"
          >
            {hasPassword ? t('change') : t('set')}
          </Button>
        }
        description={hasPassword ? t('description') : t('none')}
        icon={<KeyRoundIcon size={16} />}
        label={t('label')}
      />
      <UserPasswordDialog
        hasPassword={hasPassword}
        onChangePassword={onChangePassword}
        onDismiss={dialog.off}
        onSaved={handleSaved}
        open={dialog.value}
      />
    </>
  )
}
