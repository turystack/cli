// turystack:file-if email && !email_proof || phone && !phone_proof
// turystack:if email && !email_proof
import { EmailSchema } from '@turystack/fields'
// turystack:end
import { useDisclosure } from '@turystack/react-hooks'
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
// turystack:if phone && !phone_proof
import { PhoneIcon } from '@turystack/react-icons'
// turystack:else
import { MailIcon } from '@turystack/react-icons'
// turystack:end
import {
  Alert,
  Button,
  Flex,
  Form,
  // turystack:if email && !email_proof
  Input,
  // turystack:end
  Modal,
  toast,
  useUnsaved,
} from '@turystack/react-ui'
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'

import type {
  UserContactDialogProps,
  UserContactSettingProps,
} from '@/features/account/components/user-contact-setting/user-contact-setting.types.js'
import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import { reportError } from '@/support/report-error/report-error.js'
import { ApplicationSettingRow } from '@/ui/application-setting-row/application-setting-row.js'
// turystack:if phone && !phone_proof
import { PhoneNumberInput } from '@/ui/phone-number-input/phone-number-input.js'
// turystack:end

// turystack:if phone && !phone_proof
const E164_PHONE = /^\+[1-9]\d{7,14}$/u
// turystack:else
const userEmailSchema = EmailSchema()
// turystack:end

type UserContactValues = {
  contact: string
}

function validateUserContact(contact: string): boolean {
// turystack:if phone && !phone_required || email && !email_required
  if (contact === '') {
    return true
  }

// turystack:end
// turystack:if phone && !phone_proof
  return E164_PHONE.test(contact)
// turystack:else
  return userEmailSchema.safeParse(contact).success
// turystack:end
}

/**
 * The dialog that changes the contact, and nothing else. A refusal of the API
 * stays in the dialog with its words; a failure nobody expected is also a
 * toast and a report. Leaving it with something typed asks first.
 */
function UserContactDialog({
  contact,
  onDismiss,
  onSaved,
  onUpdateProfile,
  open,
}: UserContactDialogProps) {
  const t = useTranslations('iam.profile.contact')
  const tDetails = useTranslations('iam.profile.details')
  const errorText = useErrorText()
  const held = contact ?? ''
  const form = useForm<UserContactValues>({
    defaultValues: {
      contact: held,
    },
  })
  const { errors } = form.formState

  function close() {
    form.reset({
      contact: held,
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

  async function onSubmit(values: UserContactValues) {
// turystack:if phone && !phone_proof
    const next = values.contact
// turystack:else
    const next =
      values.contact === '' ? '' : userEmailSchema.parse(values.contact)
// turystack:end

    if (next === held) {
      close()

      return
    }

    try {
      await onUpdateProfile({
// turystack:if phone && !phone_proof
// turystack:if phone_required
        phone: next,
// turystack:else
        phone: next === '' ? null : next,
// turystack:end
// turystack:else
// turystack:if email_required
        email: next,
// turystack:else
        email: next === '' ? null : next,
// turystack:end
// turystack:end
      })
      form.reset({
        contact: next,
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
                error={errors.contact ? t('invalid') : undefined}
                label={tDetails('__UNPROVED_CONTACT__')}
              >
                <Controller
                  control={form.control}
                  name="contact"
                  rules={{
                    validate: validateUserContact,
                  }}
                  render={({ field }) => (
// turystack:if phone && !phone_proof
                    <PhoneNumberInput
                      name={field.name}
                      onBlur={field.onBlur}
                      onChange={field.onChange}
                      placeholder={t('placeholder')}
                      value={field.value}
                    />
// turystack:else
                    <Input
                      autoComplete="email"
                      inputMode="email"
                      name={field.name}
                      onBlur={field.onBlur}
                      onChange={(next) => field.onChange(next ?? '')}
                      placeholder={t('placeholder')}
                      value={field.value}
                    />
// turystack:end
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
 * The row of a contact that needs no code: the mark, what the profile holds,
 * and on the right the "Change" that opens the dialog editing it alone.
 */
export function UserContactSetting({
  audience,
  contact,
  onUpdateProfile,
}: UserContactSettingProps) {
  const t = useTranslations('iam.profile')
  const dialog = useDisclosure()
  const change = usePermissionReason([
    `${audience}:profile.update`,
  ])

  function handleSaved() {
    dialog.off()
    toast.success(t('contact.saved'))
  }

  return (
    <>
      <ApplicationSettingRow
        action={
          <Button
            ariaLabel={t('details.changeOf', {
              field: t('details.__UNPROVED_CONTACT__'),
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
        description={contact ?? t('details.empty')}
// turystack:if phone && !phone_proof
        icon={<PhoneIcon size={16} />}
// turystack:else
        icon={<MailIcon size={16} />}
// turystack:end
        label={t('details.__UNPROVED_CONTACT__')}
      />
      <UserContactDialog
        contact={contact}
        onDismiss={dialog.off}
        onSaved={handleSaved}
        onUpdateProfile={onUpdateProfile}
        open={dialog.value}
      />
    </>
  )
}
