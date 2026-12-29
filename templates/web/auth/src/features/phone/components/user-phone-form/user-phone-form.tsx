// turystack:file-if phone_required
import { zodResolver } from '@hookform/resolvers/zod'
// turystack:if sign_up_phone_code
import { useState } from 'react'
// turystack:end
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'
import type { z } from 'zod'

import { Button, Flex, Form } from '@turystack/react-ui'

import { PhoneNumberInput } from '__SCOPE__/web-ui'
import { acceptInvitationSchema } from '@/~sdk/invitation/accept-invitation.schema'
// turystack:if sign_up_phone_code
import type {
  UserPhoneCodeStepProps,
  UserPhoneFormProps,
  UserPhoneNumberStepProps,
} from '@/features/phone/components/user-phone-form/user-phone-form.types'
// turystack:else
import type { UserPhoneFormProps } from '@/features/phone/components/user-phone-form/user-phone-form.types'
// turystack:end
import { useRefusal } from '@/hooks/use-refusal/use-refusal'
// turystack:if sign_up_phone_code
import type { SentCode } from '@/hooks/use-sent-code/use-sent-code.types'
import { useSignUpCode } from '@/hooks/use-sign-up-code/use-sign-up-code'
import { ContactCodeField } from '@/ui/contact-code-field/contact-code-field'
// turystack:end
import { RefusalAlert } from '@/ui/refusal-alert/refusal-alert'

const phoneValues = acceptInvitationSchema
  .pick({
    phone: true,
  })
  .required()

type PhoneValues = z.infer<typeof phoneValues>

// turystack:if sign_up_phone_code
const codeValues = acceptInvitationSchema
  .pick({
    phone_code: true,
  })
  .required()

type CodeValues = z.infer<typeof codeValues>

function UserPhoneNumberStep({
  clientId,
  loginHint,
  onBack,
  onSendCode,
  phone,
}: UserPhoneNumberStepProps) {
  const t = useTranslations('iam.phone')
  const form = useForm<PhoneValues>({
    defaultValues: {
      phone: phone,
    },
    resolver: zodResolver(phoneValues),
  })
  const refusal = useRefusal({
    clientId,
    loginHint,
  })

  async function handleSubmit(values: PhoneValues) {
    refusal.clear()

    try {
      await onSendCode(values.phone)
    } catch (error) {
      refusal.fail(error)
    }
  }

  return (
    <Flex direction="column" gap="md">
      <RefusalAlert
        message={refusal.message}
        onSignInAgain={refusal.onSignInAgain}
      />
      <Form onSubmit={form.handleSubmit(handleSubmit)}>
        <Form.Field
          error={form.formState.errors.phone ? t('invalid') : undefined}
          label={t('label')}
        >
          <Controller
            control={form.control}
            name="phone"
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
        <Button
          block
          disabledReason={refusal.reason}
          loading={form.formState.isSubmitting}
          type="submit"
        >
          {t('submit')}
        </Button>
      </Form>
      {onBack ? (
        <Button block onClick={onBack} variant="link">
          {t('back')}
        </Button>
      ) : null}
    </Flex>
  )
}

function UserPhoneCodeStep({
  clientId,
  loginHint,
  onBack,
  onSendAgain,
  onSubmit,
  phone,
  sentCode,
}: UserPhoneCodeStepProps) {
  const t = useTranslations('iam.signUp.code')
  const form = useForm<CodeValues>({
    defaultValues: {
      phone_code: '',
    },
    resolver: zodResolver(codeValues),
  })
  const refusal = useRefusal({
    clientId,
    loginHint,
  })

  async function handleSubmit(values: CodeValues) {
    refusal.clear()

    try {
      await onSubmit({
        phone,
        phone_code: values.phone_code,
      })
    } catch (error) {
      refusal.fail(error)
    }
  }

  return (
    <Flex direction="column" gap="md">
      <RefusalAlert
        message={refusal.message}
        onSignInAgain={refusal.onSignInAgain}
      />
      <Form onSubmit={form.handleSubmit(handleSubmit)}>
        <Controller
          control={form.control}
          name="phone_code"
          render={({ field, fieldState }) => (
            <ContactCodeField
              contact={phone}
              invalid={fieldState.invalid}
              label={t('phone')}
              onChange={field.onChange}
              onRefused={refusal.show}
              onSendAgain={onSendAgain}
              sentCode={sentCode}
              value={field.value}
            />
          )}
        />
        <Button
          block
          disabledReason={refusal.reason}
          loading={form.formState.isSubmitting}
          type="submit"
        >
          {t('submit')}
        </Button>
      </Form>
      <Button block onClick={onBack} variant="link">
        {t('back')}
      </Button>
    </Flex>
  )
}

export function UserPhoneForm({
  clientId,
  loginHint,
  onBack,
  onSubmit,
  transactionId,
}: UserPhoneFormProps) {
  const signUpCode = useSignUpCode(transactionId)
  const [phone, setPhone] = useState('')
  const [sentCode, setSentCode] = useState<SentCode>()

  async function handleSendCode(next: string) {
    setSentCode(await signUpCode.sendOnce(next))
    setPhone(next)
  }

  function handleChangePhone() {
    setSentCode(undefined)
  }

  return sentCode === undefined ? (
    <UserPhoneNumberStep
      clientId={clientId}
      loginHint={loginHint}
      onBack={onBack}
      onSendCode={handleSendCode}
      phone={phone}
    />
  ) : (
    <UserPhoneCodeStep
      clientId={clientId}
      loginHint={loginHint}
      onBack={handleChangePhone}
      onSendAgain={signUpCode.sendAgain}
      onSubmit={onSubmit}
      phone={phone}
      sentCode={sentCode}
    />
  )
}
// turystack:else
export function UserPhoneForm({
  clientId,
  loginHint,
  onBack,
  onSubmit,
}: UserPhoneFormProps) {
  const t = useTranslations('iam.phone')
  const form = useForm<PhoneValues>({
    defaultValues: {
      phone: '',
    },
    resolver: zodResolver(phoneValues),
  })
  const refusal = useRefusal({
    clientId,
    loginHint,
  })

  async function handleSubmit(values: PhoneValues) {
    refusal.clear()

    try {
      await onSubmit(values)
    } catch (error) {
      refusal.fail(error)
    }
  }

  return (
    <Flex direction="column" gap="md">
      <RefusalAlert
        message={refusal.message}
        onSignInAgain={refusal.onSignInAgain}
      />
      <Form onSubmit={form.handleSubmit(handleSubmit)}>
        <Form.Field
          error={form.formState.errors.phone ? t('invalid') : undefined}
          label={t('label')}
        >
          <Controller
            control={form.control}
            name="phone"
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
        <Button
          block
          disabledReason={refusal.reason}
          loading={form.formState.isSubmitting}
          type="submit"
        >
          {t('submit')}
        </Button>
      </Form>
      {onBack ? (
        <Button block onClick={onBack} variant="link">
          {t('back')}
        </Button>
      ) : null}
    </Flex>
  )
}
// turystack:end
