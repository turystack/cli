// turystack:file-if sign_up_form
import { zodResolver } from '@hookform/resolvers/zod'
// turystack:if sign_up_email_code || sign_up_phone_code || company && sign_in_apple
import { useState } from 'react'
// turystack:end
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'
import type { z } from 'zod'

import {
  Button,
  Flex,
  Form,
  Input,
// turystack:if sign_in_password
  PasswordInput,
// turystack:end
  Typography,
} from '@turystack/react-ui'

// turystack:if !sign_up_email_code && !sign_up_phone_code
import { browserTimeZone } from '@/support/browser-time-zone/browser-time-zone'

// turystack:end
import { brand } from '__SCOPE__/brand'
// turystack:if phone_required
import { PhoneNumberInput } from '__SCOPE__/web-ui'
// turystack:end
// turystack:if !sign_up_email_code && !sign_up_phone_code
import { useSignUp } from '@/~sdk/user/sign-up'
// turystack:end
import { signUpSchema } from '@/~sdk/user/sign-up.schema'
// turystack:if sign_up_email_code || sign_up_phone_code
import { UserSignUpCodeForm } from '@/features/sign-up/components/user-sign-up-code-form/user-sign-up-code-form'
import type {
  SignUpDetails,
  SignUpSentCodes,
} from '@/features/sign-up/components/user-sign-up-code-form/user-sign-up-code-form.types'
// turystack:end
import type { UserSignUpFormProps } from '@/features/sign-up/components/user-sign-up-form/user-sign-up-form.types'
// turystack:if sign_in_social
import { SocialSignInButtons } from '@/features/social-sign-in/components/social-sign-in-buttons/social-sign-in-buttons'
// turystack:end
// turystack:if !sign_up_email_code && !sign_up_phone_code
import { useCompleteSignIn } from '@/hooks/use-complete-sign-in/use-complete-sign-in'
// turystack:end
import { useRefusal } from '@/hooks/use-refusal/use-refusal'
// turystack:if sign_up_email_code || sign_up_phone_code
import { useSignUpCode } from '@/hooks/use-sign-up-code/use-sign-up-code'
// turystack:end
// turystack:if company && sign_up_email_code || company && sign_up_phone_code || company && sign_in_apple
import { AccountExisted } from '@/ui/account-existed/account-existed'
// turystack:end
import { AuthHeading } from '@/ui/auth-heading/auth-heading'
import { RefusalAlert } from '@/ui/refusal-alert/refusal-alert'

const signUpValues = signUpSchema.omit({
  // turystack:if sign_up_email_code
  email_code: true,
  // turystack:end
  // turystack:if sign_up_phone_code
  phone_code: true,
  // turystack:end
  time_zone: true,
  transaction_id: true,
})

type SignUpValues = z.infer<typeof signUpValues>

export function UserSignUpForm({
  clientId,
  onSignIn,
  onSignedIn,
  transactionId,
}: UserSignUpFormProps) {
  const tSignIn = useTranslations('iam.signIn')
  const t = useTranslations('iam.signUp')
  // turystack:if sign_up_email_code || sign_up_phone_code
  const signUpCode = useSignUpCode(transactionId)
  const [details, setDetails] = useState<SignUpDetails>()
  const [sentCodes, setSentCodes] = useState<SignUpSentCodes>()
  // turystack:else
  const signUp = useSignUp()
  const completeSignIn = useCompleteSignIn()
  // turystack:end
  const form = useForm<SignUpValues>({
    defaultValues: {
      // turystack:if email_required
      email: '',
      // turystack:end
      name: '',
      // turystack:if company
      organization_name: '',
      // turystack:end
// turystack:if sign_in_password
      password: '',
// turystack:end
      // turystack:if phone_required
      phone: '',
      // turystack:end
    },
    resolver: zodResolver(signUpValues),
  })
// turystack:if company && sign_up_email_code || company && sign_up_phone_code || company && sign_in_apple
  const [accountUrl, setAccountUrl] = useState<string>()
// turystack:end
  const errors = form.formState.errors
  const refusal = useRefusal({
    clientId,
  })

// turystack:if company && sign_up_email_code || company && sign_up_phone_code || company && sign_in_apple
  if (accountUrl !== undefined) {
    return <AccountExisted onContinue={() => onSignedIn(accountUrl)} />
  }

// turystack:end
  if (!transactionId) {
    return <Typography>{tSignIn('missingTransaction')}</Typography>
  }

  // turystack:if sign_up_email_code || sign_up_phone_code
  async function onSubmit(values: SignUpValues) {
    refusal.clear()

    try {
      setSentCodes({
        // turystack:if sign_up_email_code
        email: await signUpCode.sendOnce(values.email),
        // turystack:end
        // turystack:if sign_up_phone_code
        phone: await signUpCode.sendOnce(values.phone),
        // turystack:end
      })
      setDetails(values)
    } catch (error) {
      refusal.fail(error)
    }
  }

  function handleBack() {
    setDetails(undefined)
  }

  if (details !== undefined && sentCodes !== undefined) {
    return (
      <UserSignUpCodeForm
        clientId={clientId}
        details={details}
// turystack:if company
        onAccountExisted={setAccountUrl}
// turystack:end
        onBack={handleBack}
        onSendAgain={signUpCode.sendAgain}
        onSignedIn={onSignedIn}
        sentCodes={sentCodes}
        transactionId={transactionId}
      />
    )
  }

  // turystack:else
  async function onSubmit(values: SignUpValues) {
    refusal.clear()

    try {
      await completeSignIn(
        clientId,
        () =>
          signUp.mutateAsync({
            body: {
              ...values,
              time_zone: browserTimeZone(),
              transaction_id: transactionId,
            },
          }),
        onSignedIn,
      )
    } catch (error) {
      refusal.fail(error)
    }
  }

  // turystack:end
  return (
    <Flex align="stretch" direction="column" gap="md">
      <AuthHeading
        description={t('description')}
        title={t('title', {
          brand: brand.name,
        })}
      />
      <Flex direction="column" gap="md">
{/* turystack:if sign_in_social */}
        <SocialSignInButtons
          clientId={clientId}
// turystack:if company && sign_in_apple
          onAccountExisted={setAccountUrl}
// turystack:end
// turystack:if sign_in_apple
          onSignedIn={onSignedIn}
// turystack:end
// turystack:if company
          signUp
// turystack:end
          transactionId={transactionId}
        />
{/* turystack:end */}
        <RefusalAlert
          message={refusal.message}
          onSignInAgain={refusal.onSignInAgain}
        />
        <Form onSubmit={form.handleSubmit(onSubmit)}>
          <Form.Field
            error={errors.name ? t('name.invalid') : undefined}
            label={t('name.label')}
          >
            <Controller
              control={form.control}
              name="name"
              render={({ field }) => (
                <Input
                  autoComplete="name"
                  name={field.name}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  placeholder={t('name.placeholder')}
                  value={field.value}
                />
              )}
            />
          </Form.Field>
          {/* turystack:if email_required */}
          <Form.Field
            error={errors.email ? t('email.invalid') : undefined}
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
          {/* turystack:if phone_required */}
          <Form.Field
            error={errors.phone ? t('phone.invalid') : undefined}
            label={t('phone.label')}
          >
            <Controller
              control={form.control}
              name="phone"
              render={({ field }) => (
                <PhoneNumberInput
                  name={field.name}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  placeholder={t('phone.placeholder')}
                  value={field.value}
                />
              )}
            />
          </Form.Field>
          {/* turystack:end */}
          {/* turystack:if company */}
          <Form.Field
            error={
              errors.organization_name ? t('organization.invalid') : undefined
            }
            label={t('organization.label')}
            tooltip={t('organization.tooltip')}
          >
            <Controller
              control={form.control}
              name="organization_name"
              render={({ field }) => (
                <Input
                  autoComplete="organization"
                  name={field.name}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  placeholder={t('organization.placeholder')}
                  value={field.value}
                />
              )}
            />
          </Form.Field>
          {/* turystack:end */}
{/* turystack:if sign_in_password */}
          <Form.Field
            error={errors.password ? t('password.hint') : undefined}
            label={t('password.label')}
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
                  placeholder={t('password.placeholder')}
                  showStrength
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
            {t('submit')}
          </Button>
        </Form>
        <Flex align="center" gap="xs" justify="center" wrap="wrap">
          <Typography component="span" size="sm" variant="muted">
            {t('haveAccount')}
          </Typography>
          <Button onClick={onSignIn} size="sm" variant="link">
            {t('signIn')}
          </Button>
        </Flex>
      </Flex>
    </Flex>
  )
}
