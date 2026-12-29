// turystack:file-if phone_proof
import { useDisclosure } from '@turystack/react-hooks'
import { PhoneIcon } from '@turystack/react-icons'
import { Button, Form } from '@turystack/react-ui'
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'

import type {
  UserPhoneDialogProps,
  UserPhoneSettingProps,
} from '@/features/account/components/user-phone-setting/user-phone-setting.types.js'
import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import { ApplicationCodeVerification } from '@/ui/application-code-verification/application-code-verification.js'
import { ApplicationSettingRow } from '@/ui/application-setting-row/application-setting-row.js'
import { PhoneNumberInput } from '@/ui/phone-number-input/phone-number-input.js'

/**
 * The address follows the API's rules: the contract builds it from this same
 * schema of `@turystack/fields`.
 */
const E164_PHONE = /^\+[1-9]\d{7,14}$/u

type UserPhoneValues = {
  phone: string
}

function validateUserPhone(phone: string): boolean {
  return E164_PHONE.test(phone)
}

/**
 * The shared code dialog over the new address: the field that takes it
 * first, then the code sent to it. Leaving it with something typed asks
 * first; the address left is told by the API once the change lands.
 */
function UserPhoneDialog({
  onConfirmPhoneChange,
  onDismiss,
  onRequestPhoneChange,
  open,
}: UserPhoneDialogProps) {
  const t = useTranslations('iam.profile.phone')
  const form = useForm<UserPhoneValues>({
    defaultValues: {
      phone: '',
    },
  })

  function close() {
    form.reset({
      phone: '',
    })
    onDismiss()
  }

  async function requestTarget() {
    const valid = await form.trigger('phone')

    return valid ? form.getValues('phone') : undefined
  }

  function sendCode(phone: string) {
    return onRequestPhoneChange({
      phone,
    })
  }

  function submitCode(code: string, phone: string) {
    return onConfirmPhoneChange({
      code,
      phone,
    })
  }

  return (
    <ApplicationCodeVerification
      description={t('dialog')}
      highlights={[
        t('highlights.signIn'),
        t('highlights.codes'),
      ]}
      mark={<PhoneIcon size={20} />}
      notSent={t('notSent')}
      notVerified={t('notChanged')}
      onDismiss={close}
      onRequestTarget={requestTarget}
      onSendCode={sendCode}
      onSubmitCode={submitCode}
      open={open}
      request={
        <Form.Field
          error={form.formState.errors.phone ? t('invalid') : undefined}
          label={t('newLabel')}
        >
          <Controller
            control={form.control}
            name="phone"
            rules={{
              validate: validateUserPhone,
            }}
            render={({ field }) => (
              <PhoneNumberInput
                name={field.name}
                onBlur={field.onBlur}
                onChange={field.onChange}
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
 * The phone row of the profile: the mark, the number held, and on the
 * right the "Change" that opens the dialog moving the account to another
 * number — a code to the new one first, then the code back. The dialog
 * ends on its own success state, so no toast repeats it.
 */
export function UserPhoneSetting({
  audience,
  phone,
  onConfirmPhoneChange,
  onRequestPhoneChange,
}: UserPhoneSettingProps) {
  const t = useTranslations('iam.profile')
  const dialog = useDisclosure()
  const change = usePermissionReason([
    `${audience}:profile.change_phone`,
    `${audience}:profile.confirm_phone_change`,
  ])

  return (
    <>
      <ApplicationSettingRow
        action={
          <Button
            ariaLabel={t('details.changeOf', {
              field: t('details.phone'),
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
        // turystack:if phone_required
        description={phone}
        // turystack:else
        description={phone ?? t('details.empty')}
        // turystack:end
        icon={<PhoneIcon size={16} />}
        label={t('details.phone')}
      />
      <UserPhoneDialog
        onConfirmPhoneChange={onConfirmPhoneChange}
        onDismiss={dialog.off}
        onRequestPhoneChange={onRequestPhoneChange}
        open={dialog.value}
      />
    </>
  )
}
