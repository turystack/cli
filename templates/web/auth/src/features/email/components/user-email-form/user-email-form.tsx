// turystack:file-if account_form && invitation_email
import { zodResolver } from '@hookform/resolvers/zod'
// turystack:if invitation_email_code
import { useState } from 'react'
// turystack:end
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'
import type { z } from 'zod'

import { Button, Flex, Form, Input } from '@turystack/react-ui'

import { acceptInvitationSchema } from '@/~sdk/invitation/accept-invitation.schema'
// turystack:if invitation_email_code
import type {
  UserEmailCodeStepProps,
  UserEmailFormProps,
  UserEmailNumberStepProps,
} from '@/features/email/components/user-email-form/user-email-form.types'
// turystack:else
import type { UserEmailFormProps } from '@/features/email/components/user-email-form/user-email-form.types'
// turystack:end
import { useRefusal } from '@/hooks/use-refusal/use-refusal'
// turystack:if invitation_email_code
import type { SentCode } from '@/hooks/use-sent-code/use-sent-code.types'
import { useSignUpCode } from '@/hooks/use-sign-up-code/use-sign-up-code'
import { ContactCodeField } from '@/ui/contact-code-field/contact-code-field'
// turystack:end
import { RefusalAlert } from '@/ui/refusal-alert/refusal-alert'

const emailValues = acceptInvitationSchema
  .pick({
    email: true,
  })
  .required()

type EmailValues = z.infer<typeof emailValues>

// turystack:if invitation_email_code
const codeValues = acceptInvitationSchema
  .pick({
    email_code: true,
  })
  .required()

type CodeValues = z.infer<typeof codeValues>

function UserEmailNumberStep({
  clientId,
  loginHint,
  onBack,
  onSendCode,
  email,
}: UserEmailNumberStepProps) {
  const t = useTranslations('iam.email')
  const form = useForm<EmailValues>({
    defaultValues: {
      email: email,
    },
    resolver: zodResolver(emailValues),
  })
  const refusal = useRefusal({
    clientId,
    loginHint,
  })

  async function handleSubmit(values: EmailValues) {
    refusal.clear()

    try {
      await onSendCode(values.email)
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
          error={form.formState.errors.email ? t('invalid') : undefined}
          label={t('label')}
        >
          <Controller
            control={form.control}
            name="email"
            render={({ field }) => (
              <Input
                autoComplete="email"
                inputMode="email"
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

function UserEmailCodeStep({
  clientId,
  loginHint,
  onBack,
  onSendAgain,
  onSubmit,
  email,
  sentCode,
}: UserEmailCodeStepProps) {
  const t = useTranslations('iam.signUp.code')
  const form = useForm<CodeValues>({
    defaultValues: {
      email_code: '',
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
        email,
        email_code: values.email_code,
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
          name="email_code"
          render={({ field, fieldState }) => (
            <ContactCodeField
              contact={email}
              invalid={fieldState.invalid}
              label={t('email')}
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

export function UserEmailForm({
  clientId,
  loginHint,
  onBack,
  onSubmit,
  transactionId,
}: UserEmailFormProps) {
  const signUpCode = useSignUpCode(transactionId)
  const [email, setEmail] = useState('')
  const [sentCode, setSentCode] = useState<SentCode>()

  async function handleSendCode(next: string) {
    setSentCode(await signUpCode.sendOnce(next))
    setEmail(next)
  }

  function handleChangeEmail() {
    setSentCode(undefined)
  }

  return sentCode === undefined ? (
    <UserEmailNumberStep
      clientId={clientId}
      loginHint={loginHint}
      onBack={onBack}
      onSendCode={handleSendCode}
      email={email}
    />
  ) : (
    <UserEmailCodeStep
      clientId={clientId}
      loginHint={loginHint}
      onBack={handleChangeEmail}
      onSendAgain={signUpCode.sendAgain}
      onSubmit={onSubmit}
      email={email}
      sentCode={sentCode}
    />
  )
}
// turystack:else
export function UserEmailForm({
  clientId,
  loginHint,
  onBack,
  onSubmit,
}: UserEmailFormProps) {
  const t = useTranslations('iam.email')
  const form = useForm<EmailValues>({
    defaultValues: {
      email: '',
    },
    resolver: zodResolver(emailValues),
  })
  const refusal = useRefusal({
    clientId,
    loginHint,
  })

  async function handleSubmit(values: EmailValues) {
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
          error={form.formState.errors.email ? t('invalid') : undefined}
          label={t('label')}
        >
          <Controller
            control={form.control}
            name="email"
            render={({ field }) => (
              <Input
                autoComplete="email"
                inputMode="email"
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
