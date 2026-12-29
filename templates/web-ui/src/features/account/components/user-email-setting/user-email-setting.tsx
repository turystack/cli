// turystack:file-if email_proof
import { EmailSchema } from '@turystack/fields'
import { useDisclosure } from '@turystack/react-hooks'
import { MailIcon } from '@turystack/react-icons'
import { Button, Form, Input } from '@turystack/react-ui'
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'

import type {
  UserEmailDialogProps,
  UserEmailSettingProps,
} from '@/features/account/components/user-email-setting/user-email-setting.types.js'
import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import { ApplicationCodeVerification } from '@/ui/application-code-verification/application-code-verification.js'
import { ApplicationSettingRow } from '@/ui/application-setting-row/application-setting-row.js'

/**
 * The address follows the API's rules: the contract builds it from this same
 * schema of `@turystack/fields`.
 */
const userEmailSchema = EmailSchema()

type UserEmailValues = {
  email: string
}

function validateUserEmail(email: string): boolean {
  return userEmailSchema.safeParse(email).success
}

/**
 * The shared code dialog over the new address: the field that takes it
 * first, then the code sent to it. Leaving it with something typed asks
 * first; the address left is told by the API once the change lands.
 */
function UserEmailDialog({
  onConfirmEmailChange,
  onDismiss,
  onRequestEmailChange,
  open,
}: UserEmailDialogProps) {
  const t = useTranslations('iam.profile.email')
  const form = useForm<UserEmailValues>({
    defaultValues: {
      email: '',
    },
  })

  function close() {
    form.reset({
      email: '',
    })
    onDismiss()
  }

  async function requestTarget() {
    const valid = await form.trigger('email')

    return valid ? userEmailSchema.parse(form.getValues('email')) : undefined
  }

  function sendCode(email: string) {
    return onRequestEmailChange({
      email,
    })
  }

  function submitCode(code: string, email: string) {
    return onConfirmEmailChange({
      code,
      email,
    })
  }

  return (
    <ApplicationCodeVerification
      description={t('dialog')}
      highlights={[
        t('highlights.signIn'),
        t('highlights.notices'),
        // turystack:if email_required
        t('highlights.previous'),
        // turystack:end
      ]}
      mark={<MailIcon size={20} />}
      notSent={t('notSent')}
      notVerified={t('notChanged')}
      onDismiss={close}
      onRequestTarget={requestTarget}
      onSendCode={sendCode}
      onSubmitCode={submitCode}
      open={open}
      request={
        <Form.Field
          error={form.formState.errors.email ? t('invalid') : undefined}
          label={t('newLabel')}
        >
          <Controller
            control={form.control}
            name="email"
            rules={{
              validate: validateUserEmail,
            }}
            render={({ field }) => (
              <Input
                autoComplete="email"
                inputMode="email"
                name={field.name}
                onBlur={field.onBlur}
                onChange={(next) => field.onChange(next ?? '')}
                placeholder={t('placeholder')}
                value={field.value}
              />
            )}
          />
        </Form.Field>
      }
      requestDirty={form.formState.isDirty}
      submit={t('submit')}
      title={t('title')}
      verifiedDescription={t('savedDescription')}
      verifiedTitle={t('saved')}
    />
  )
}

/**
 * The e-mail row of the profile: the mark, the address held, and on the
 * right the "Change" that opens the dialog moving the account to another
 * address — a code to the new one first, then the code back. The dialog
 * ends on its own success state, so no toast repeats it.
 */
export function UserEmailSetting({
  audience,
  email,
  onConfirmEmailChange,
  onRequestEmailChange,
}: UserEmailSettingProps) {
  const t = useTranslations('iam.profile')
  const dialog = useDisclosure()
  const change = usePermissionReason([
    `${audience}:profile.change_email`,
    `${audience}:profile.confirm_email_change`,
  ])

  return (
    <>
      <ApplicationSettingRow
        action={
          <Button
            ariaLabel={t('details.changeOf', {
              field: t('details.email'),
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
        // turystack:if email_required
        description={email}
        // turystack:else
        description={email ?? t('details.empty')}
        // turystack:end
        icon={<MailIcon size={16} />}
        label={t('details.email')}
      />
      <UserEmailDialog
        onConfirmEmailChange={onConfirmEmailChange}
        onDismiss={dialog.off}
        onRequestEmailChange={onRequestEmailChange}
        open={dialog.value}
      />
    </>
  )
}
