// turystack:file-if sign_in_password
import { zodResolver } from '@hookform/resolvers/zod'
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
  PasswordInput,
  Typography,
} from '@turystack/react-ui'

import { brand } from '__SCOPE__/brand'
// turystack:if sign_up_form
import { opensSignUp } from '__SCOPE__/oauth-clients'
// turystack:end
import { useSignIn } from '@/~sdk/session/sign-in'
import { signInSchema } from '@/~sdk/session/sign-in.schema'
import type { UserSignInFormProps } from '@/features/sign-in/components/user-sign-in-form/user-sign-in-form.types'
// turystack:if sign_in_social
import { SocialSignInButtons } from '@/features/social-sign-in/components/social-sign-in-buttons/social-sign-in-buttons'
// turystack:end
import { useCompleteSignIn } from '@/hooks/use-complete-sign-in/use-complete-sign-in'
import { useRefusal } from '@/hooks/use-refusal/use-refusal'
import { AuthHeading } from '@/ui/auth-heading/auth-heading'
// turystack:if phone_proof
import { IdentifierField } from '@/ui/identifier-field/identifier-field'
// turystack:end
import { RefusalAlert } from '@/ui/refusal-alert/refusal-alert'

const signInValues = signInSchema.omit({
  transaction_id: true,
})

type SignInValues = z.infer<typeof signInValues>

export function UserSignInForm({
  clientId,
  onForgotPassword,
  onSignedIn,
// turystack:if sign_up_form
  onSignUp,
// turystack:end
// turystack:if sign_in_code
  onUseCode,
// turystack:end
  transactionId,
}: UserSignInFormProps) {
  const t = useTranslations('iam.signIn')
  const signIn = useSignIn()
  const completeSignIn = useCompleteSignIn()
// turystack:if sign_up_form
  const signUpOpen = opensSignUp(clientId)
// turystack:end
  const form = useForm<SignInValues>({
    defaultValues: {
      __IDENTIFIER__: '',
      password: '',
    },
    resolver: zodResolver(signInValues),
  })
  const refusal = useRefusal({
    clientId,
  })

  async function onSubmit(values: SignInValues) {
    refusal.clear()

    try {
      await completeSignIn(
        clientId,
        () =>
          signIn.mutateAsync({
            body: {
              ...values,
              transaction_id: transactionId,
            },
          }),
        onSignedIn,
      )
    } catch (error) {
      refusal.fail(error)
    }
  }

  if (!transactionId) {
    return <Typography>{t('missingTransaction')}</Typography>
  }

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
// turystack:if sign_in_apple
          onSignedIn={onSignedIn}
// turystack:end
          transactionId={transactionId}
        />
{/* turystack:end */}
        <RefusalAlert
          message={refusal.message}
          onSignInAgain={refusal.onSignInAgain}
// turystack:if company && sign_up_form
          onSignUp={refusal.denied && signUpOpen ? onSignUp : undefined}
// turystack:end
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
          <Form.Field
            error={
              form.formState.errors.password
                ? t('password.required')
                : undefined
            }
            label={t('password.label')}
          >
            <Controller
              control={form.control}
              name="password"
              render={({ field }) => (
                <PasswordInput
                  autoComplete="current-password"
                  name={field.name}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  placeholder={t('password.placeholder')}
                  value={field.value}
                />
              )}
            />
          </Form.Field>
          <Flex justify="end">
            <Button onClick={onForgotPassword} size="sm" variant="link">
              {t('forgotPassword')}
            </Button>
          </Flex>
          <Button
            block
            disabledReason={refusal.reason}
            loading={form.formState.isSubmitting}
            type="submit"
          >
            {t('submit')}
          </Button>
        </Form>
{/* turystack:if sign_in_code */}
        <Button block onClick={onUseCode} variant="outline">
          {t('useCode')}
        </Button>
{/* turystack:end */}
{/* turystack:if sign_up_form */}
        {signUpOpen ? (
          <Flex align="center" gap="xs" justify="center" wrap="wrap">
            <Typography component="span" size="sm" variant="muted">
              {t('noAccount')}
            </Typography>
            <Button onClick={onSignUp} size="sm" variant="link">
              {t('signUp')}
            </Button>
          </Flex>
        ) : null}
{/* turystack:end */}
      </Flex>
    </Flex>
  )
}
