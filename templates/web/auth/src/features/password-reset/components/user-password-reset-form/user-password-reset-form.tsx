// turystack:file-if sign_in_password
import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'
import type { z } from 'zod'

import {
  Button,
  Flex,
  Form,
  // turystack:if !phone_proof
  Input,
  // turystack:end
  OTPInput,
  PasswordInput,
  Typography,
  toast,
} from '@turystack/react-ui'

import { useSendCode } from '@/~sdk/session/send-code'
import { useResetPassword } from '@/~sdk/user/reset-password'
import { resetPasswordSchema } from '@/~sdk/user/reset-password.schema'
import type {
  UserPasswordResetFormProps,
  UserResetCodeStepProps,
  UserReset__Identifier__StepProps,
} from '@/features/password-reset/components/user-password-reset-form/user-password-reset-form.types'
import { useCompleteSignIn } from '@/hooks/use-complete-sign-in/use-complete-sign-in'
import { useRefusal } from '@/hooks/use-refusal/use-refusal'
import { useSentCode } from '@/hooks/use-sent-code/use-sent-code'
import type { SentCode } from '@/hooks/use-sent-code/use-sent-code.types'
import { AuthHeading } from '@/ui/auth-heading/auth-heading'
// turystack:if phone_proof
import { IdentifierField } from '@/ui/identifier-field/identifier-field'
// turystack:end
import { RefusalAlert } from '@/ui/refusal-alert/refusal-alert'

const __IDENTIFIER__Values = resetPasswordSchema.pick({
  __IDENTIFIER__: true,
})

const resetValues = resetPasswordSchema
  .pick({
    code: true,
    password: true,
  })
  .extend({
    confirmation: resetPasswordSchema.shape.password,
  })
  .refine((values) => values.password === values.confirmation, {
    path: [
      'confirmation',
    ],
  })

type __Identifier__Values = z.infer<typeof __IDENTIFIER__Values>

type ResetValues = z.infer<typeof resetValues>

const CODE_PATTERN = [
  3,
  3,
]

// turystack:if sign_up_code
function UserReset__Identifier__Step({
  clientId,
  onRequested,
  transactionId,
}: UserReset__Identifier__StepProps) {
// turystack:else
function UserReset__Identifier__Step({
  clientId,
  onRequested,
}: UserReset__Identifier__StepProps) {
// turystack:end
  const t = useTranslations('iam.reset')
  const requestCode = useSendCode()
  const form = useForm<__Identifier__Values>({
    defaultValues: {
      __IDENTIFIER__: '',
    },
    resolver: zodResolver(__IDENTIFIER__Values),
  })
  const refusal = useRefusal({
    clientId,
  })

  async function onSubmit(values: __Identifier__Values) {
    refusal.clear()

    try {
      const sent = await requestCode.mutateAsync({
        body: {
          __IDENTIFIER__: values.__IDENTIFIER__,
          purpose: 'password_reset',
          // turystack:if sign_up_code
          transaction_id: transactionId,
          // turystack:end
        },
      })
      onRequested(values.__IDENTIFIER__, sent)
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
      <Form onSubmit={form.handleSubmit(onSubmit)}>
        {/* turystack:if phone_proof */}
        <Controller
          control={form.control}
          name="identifier"
          render={({ field, fieldState }) => (
            <IdentifierField
              invalid={fieldState.invalid}
              name={field.name}
              onBlur={field.onBlur}
              onChange={field.onChange}
              value={field.value}
            />
          )}
        />
        {/* turystack:else */}
        <Form.Field
          error={form.formState.errors.email ? t('emailInvalid') : undefined}
          label={t('email')}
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
                placeholder={t('emailPlaceholder')}
                value={field.value}
              />
            )}
          />
        </Form.Field>
        {/* turystack:end */}
        <Button
          block
          disabledReason={refusal.reason}
          loading={form.formState.isSubmitting}
          type="submit"
        >
          {t('send')}
        </Button>
      </Form>
    </Flex>
  )
}

function UserResetCodeStep({
  clientId,
  __IDENTIFIER__,
  onChange__Identifier__,
  onReset,
  sentCode,
  transactionId,
}: UserResetCodeStepProps) {
  const t = useTranslations('iam.reset')
  const tApp = useTranslations('app')
  const requestCode = useSendCode()
  const resetPassword = useResetPassword()
  const completeSignIn = useCompleteSignIn()
  const [resending, setResending] = useState(false)
  const countdown = useSentCode(sentCode)
  const form = useForm<ResetValues>({
    defaultValues: {
      code: '',
      confirmation: '',
      password: '',
    },
    resolver: zodResolver(resetValues),
  })
  const { errors } = form.formState
  const refusal = useRefusal({
    clientId,
  })

  async function onSubmit(values: ResetValues) {
    refusal.clear()

    try {
      await completeSignIn(
        clientId,
        () =>
          resetPassword.mutateAsync({
            body: {
              code: values.code,
              __IDENTIFIER__,
              password: values.password,
              transaction_id: transactionId,
            },
          }),
        onReset,
      )
    } catch (error) {
      refusal.fail(error)
    }
  }

  async function handleResend() {
    setResending(true)
    refusal.clear()

    try {
      const sent = await requestCode.mutateAsync({
        body: {
          __IDENTIFIER__,
          purpose: 'password_reset',
          // turystack:if sign_up_code
          transaction_id: transactionId,
          // turystack:end
        },
      })
      countdown.restart(sent)
      toast.success(t('resent'))
    } catch (error) {
      refusal.show(error)
      countdown.hold(error)
    } finally {
      setResending(false)
    }
  }

  const refusedCode = errors.code ? t('codeInvalid') : undefined
  const codeError = countdown.expired ? tApp('codeExpired') : refusedCode

  return (
    <Flex direction="column" gap="md">
      <RefusalAlert
        message={refusal.message}
        onSignInAgain={refusal.onSignInAgain}
      />
      <Form onSubmit={form.handleSubmit(onSubmit)}>
        <Form.Field
          description={codeError ? undefined : t('codeHint')}
          error={codeError}
          label={t('code')}
        >
          <Controller
            control={form.control}
            name="code"
            render={({ field }) => (
              <OTPInput
                onChange={field.onChange}
                pattern={CODE_PATTERN}
                placeholder={t('codePlaceholder')}
                value={field.value}
              />
            )}
          />
        </Form.Field>
        <Form.Field
          error={errors.password ? t('passwordHint') : undefined}
          label={t('password')}
        >
          <Controller
            control={form.control}
            name="password"
            render={({ field }) => (
              <PasswordInput
                autoComplete="new-password"
                name={field.name}
                onBlur={field.onBlur}
                onChange={field.onChange}
                placeholder={t('passwordPlaceholder')}
                showStrength
                value={field.value}
              />
            )}
          />
        </Form.Field>
        <Form.Field
          description={errors.confirmation ? undefined : t('confirmationHint')}
          error={errors.confirmation ? t('mismatch') : undefined}
          label={t('confirmation')}
        >
          <Controller
            control={form.control}
            name="confirmation"
            render={({ field }) => (
              <PasswordInput
                autoComplete="new-password"
                name={field.name}
                onBlur={field.onBlur}
                onChange={field.onChange}
                placeholder={t('confirmationPlaceholder')}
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
      <Flex gap="sm" justify="between" wrap="wrap">
        <Button
          disabled={countdown.waiting}
          loading={resending}
          onClick={handleResend}
          size="sm"
          variant="link"
        >
          {countdown.waiting
            ? t('resendIn', {
                time: countdown.time,
              })
            : t('resend')}
        </Button>
        <Button onClick={onChange__Identifier__} size="sm" variant="link">
          {t('change__Identifier__')}
        </Button>
      </Flex>
    </Flex>
  )
}

export function UserPasswordResetForm({
  clientId,
  onReset,
  onSignIn,
  transactionId,
}: UserPasswordResetFormProps) {
  const t = useTranslations('iam.reset')
  const tSignIn = useTranslations('iam.signIn')
  const [__IDENTIFIER__, set__Identifier__] = useState<string | null>(null)
  const [sentCode, setSentCode] = useState<SentCode>()

  function handleRequested(address: string, sent: SentCode) {
    setSentCode(sent)
    set__Identifier__(address)
  }

  function handleChange__Identifier__() {
    set__Identifier__(null)
  }

  if (!transactionId) {
    return <Typography>{tSignIn('missingTransaction')}</Typography>
  }

  return (
    <Flex align="stretch" direction="column" gap="md">
      <AuthHeading
        description={
          __IDENTIFIER__ === null
            ? t('description')
            : t('sent', {
                __IDENTIFIER__,
              })
        }
        title={t('title')}
      />
      <Flex direction="column" gap="md">
        {__IDENTIFIER__ === null ? (
          <UserReset__Identifier__Step
            clientId={clientId}
            onRequested={handleRequested}
            // turystack:if sign_up_code
            transactionId={transactionId}
            // turystack:end
          />
        ) : (
          <UserResetCodeStep
            clientId={clientId}
            __IDENTIFIER__={__IDENTIFIER__}
            onChange__Identifier__={handleChange__Identifier__}
            onReset={onReset}
            sentCode={sentCode}
            transactionId={transactionId}
          />
        )}
        <Button block onClick={onSignIn} variant="link">
          {t('backToSignIn')}
        </Button>
      </Flex>
    </Flex>
  )
}
