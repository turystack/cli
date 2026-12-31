// turystack:file-if sign_in_code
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
  Typography,
} from '@turystack/react-ui'

// turystack:if !sign_in_password
import { brand } from '__SCOPE__/brand'
// turystack:end
// turystack:if !sign_in_password && sign_up_form || company && sign_up_form
import { opensSignUp } from '__SCOPE__/oauth-clients'
// turystack:end
import { useSendCode } from '@/~sdk/session/send-code'
import { useSignInWithCode } from '@/~sdk/session/sign-in-with-code'
import { signInWithCodeSchema } from '@/~sdk/session/sign-in-with-code.schema'
import type {
  UserCode__Identifier__StepProps,
  UserCodeEntryStepProps,
  UserCodeSignInFormProps,
} from '@/features/code-sign-in/components/user-code-sign-in-form/user-code-sign-in-form.types'
// turystack:if !sign_in_password && sign_in_social
import { SocialSignInButtons } from '@/features/social-sign-in/components/social-sign-in-buttons/social-sign-in-buttons'
// turystack:end
import { useCompleteSignIn } from '@/hooks/use-complete-sign-in/use-complete-sign-in'
import { useRefusal } from '@/hooks/use-refusal/use-refusal'
import { useSentCode } from '@/hooks/use-sent-code/use-sent-code'
import type { SentCode } from '@/hooks/use-sent-code/use-sent-code.types'
import { AuthHeading } from '@/ui/auth-heading/auth-heading'
// turystack:if phone_proof
import { IdentifierField } from '@/ui/identifier-field/identifier-field'
// turystack:end
import { RefusalAlert } from '@/ui/refusal-alert/refusal-alert'

const __IDENTIFIER__Values = signInWithCodeSchema.pick({
  __IDENTIFIER__: true,
})

const codeValues = signInWithCodeSchema.pick({
  code: true,
})

type __Identifier__Values = z.infer<typeof __IDENTIFIER__Values>

type CodeValues = z.infer<typeof codeValues>

const CODE_PATTERN = [
  3,
  3,
]

export function UserCodeSignInForm({
  clientId,
  onSignedIn,
// turystack:if sign_in_password
  onUsePassword,
// turystack:end
// turystack:if !sign_in_password && sign_up_form || company && sign_up_form
  onSignUp,
// turystack:end
  transactionId,
}: UserCodeSignInFormProps) {
  const t = useTranslations('iam.code')
  const tSignIn = useTranslations('iam.signIn')
// turystack:if !sign_in_password && sign_up_form || company && sign_up_form
  const signUpOpen = opensSignUp(clientId)
// turystack:end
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
// turystack:if sign_in_password
        title={t('title')}
// turystack:else
        title={tSignIn('title', {
          brand: brand.name,
        })}
// turystack:end
      />
      <Flex direction="column" gap="md">
{/* turystack:if !sign_in_password && sign_in_social */}
        {__IDENTIFIER__ === null ? (
          <SocialSignInButtons
            clientId={clientId}
// turystack:if sign_in_apple
            onSignedIn={onSignedIn}
// turystack:end
            transactionId={transactionId}
          />
        ) : null}
{/* turystack:end */}
        {__IDENTIFIER__ === null ? (
          <UserCode__Identifier__Step
            clientId={clientId}
            onRequested={handleRequested}
            // turystack:if sign_up_code
            transactionId={transactionId}
            // turystack:end
          />
        ) : (
          <UserCodeEntryStep
            clientId={clientId}
            __IDENTIFIER__={__IDENTIFIER__}
            onChange__Identifier__={handleChange__Identifier__}
            onSignedIn={onSignedIn}
// turystack:if company && sign_up_form
            onSignUp={signUpOpen ? onSignUp : undefined}
// turystack:end
            sentCode={sentCode}
            transactionId={transactionId}
          />
        )}
{/* turystack:if !sign_in_password && sign_up_form */}
        {signUpOpen && __IDENTIFIER__ === null ? (
          <Flex align="center" gap="xs" justify="center" wrap="wrap">
            <Typography component="span" size="sm" variant="muted">
              {tSignIn('noAccount')}
            </Typography>
            <Button onClick={onSignUp} size="sm" variant="link">
              {tSignIn('signUp')}
            </Button>
          </Flex>
        ) : null}
{/* turystack:end */}
{/* turystack:if sign_in_password */}
        <Button block onClick={onUsePassword} variant="link">
          {t('usePassword')}
        </Button>
{/* turystack:end */}
      </Flex>
    </Flex>
  )
}

// turystack:if sign_up_code
function UserCode__Identifier__Step({
  clientId,
  onRequested,
  transactionId,
}: UserCode__Identifier__StepProps) {
// turystack:else
function UserCode__Identifier__Step({ clientId, onRequested }: UserCode__Identifier__StepProps) {
// turystack:end
  const t = useTranslations('iam.code')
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
          purpose: 'sign_in',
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
// turystack:if sign_in_password && phone_proof && email_proof && sign_in_email_code && !sign_in_phone_code || sign_in_password && phone_proof && email_proof && !sign_in_email_code && sign_in_phone_code
              kind="__CODE_CONTACT__"
// turystack:end
              name={field.name}
              onBlur={field.onBlur}
              onChange={field.onChange}
              value={field.value}
            />
          )}
        />
        {/* turystack:else */}
        <Form.Field
          error={form.formState.errors.email ? t('email.invalid') : undefined}
          label={t('email.label')}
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
                placeholder={t('email.placeholder')}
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

function UserCodeEntryStep({
  clientId,
  __IDENTIFIER__,
  onChange__Identifier__,
  onSignedIn,
// turystack:if company && sign_up_form
  onSignUp,
// turystack:end
  sentCode,
  transactionId,
}: UserCodeEntryStepProps) {
  const t = useTranslations('iam.code')
  const tApp = useTranslations('app')
  const requestCode = useSendCode()
  const signInWithCode = useSignInWithCode()
  const completeSignIn = useCompleteSignIn()
  const [resending, setResending] = useState(false)
  const countdown = useSentCode(sentCode)
  const form = useForm<CodeValues>({
    defaultValues: {
      code: '',
    },
    resolver: zodResolver(codeValues),
  })
  const refusal = useRefusal({
    clientId,
  })

  async function onSubmit(values: CodeValues) {
    refusal.clear()

    try {
      await completeSignIn(
        clientId,
        () =>
          signInWithCode.mutateAsync({
            body: {
              code: values.code,
              __IDENTIFIER__,
              transaction_id: transactionId,
            },
          }),
        onSignedIn,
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
          purpose: 'sign_in',
          // turystack:if sign_up_code
          transaction_id: transactionId,
          // turystack:end
        },
      })
      countdown.restart(sent)
    } catch (error) {
      refusal.show(error)
      countdown.hold(error)
    } finally {
      setResending(false)
    }
  }

  const refusedCode = form.formState.errors.code ? t('code.invalid') : undefined
  const codeError = countdown.expired ? tApp('codeExpired') : refusedCode

  return (
    <Flex direction="column" gap="md">
      <RefusalAlert
        message={refusal.message}
        onSignInAgain={refusal.onSignInAgain}
// turystack:if company && sign_up_form
        onSignUp={refusal.denied ? onSignUp : undefined}
// turystack:end
      />
      <Form onSubmit={form.handleSubmit(onSubmit)}>
        <Form.Field
          description={codeError ? undefined : t('code.hint')}
          error={codeError}
          label={t('code.label')}
        >
          <Controller
            control={form.control}
            name="code"
            render={({ field }) => (
              <OTPInput
                onChange={field.onChange}
                pattern={CODE_PATTERN}
                placeholder={t('code.placeholder')}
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
