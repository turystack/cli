// turystack:file-if sign_up_email_code || sign_up_phone_code && sign_up_form
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'
import type { z } from 'zod'

import { Button, Flex, Form } from '@turystack/react-ui'

import { browserTimeZone } from '@/support/browser-time-zone/browser-time-zone'

import { useSignUp } from '@/~sdk/user/sign-up'
import { signUpSchema } from '@/~sdk/user/sign-up.schema'
import type { UserSignUpCodeFormProps } from '@/features/sign-up/components/user-sign-up-code-form/user-sign-up-code-form.types'
import { useCompleteSignIn } from '@/hooks/use-complete-sign-in/use-complete-sign-in'
import { useRefusal } from '@/hooks/use-refusal/use-refusal'
import { AuthHeading } from '@/ui/auth-heading/auth-heading'
import { ContactCodeField } from '@/ui/contact-code-field/contact-code-field'
import { RefusalAlert } from '@/ui/refusal-alert/refusal-alert'

const codeValues = signUpSchema.pick({
// turystack:if sign_up_email_code
  email_code: true,
// turystack:end
// turystack:if sign_up_phone_code
  phone_code: true,
// turystack:end
})

type CodeValues = z.infer<typeof codeValues>

export function UserSignUpCodeForm({
  clientId,
  details,
// turystack:if company
  onAccountExisted,
// turystack:end
  onBack,
  onSendAgain,
  onSignedIn,
  sentCodes,
  transactionId,
}: UserSignUpCodeFormProps) {
  const t = useTranslations('iam.signUp.code')
  const signUp = useSignUp()
  const completeSignIn = useCompleteSignIn()
  const form = useForm<CodeValues>({
    defaultValues: {
// turystack:if sign_up_email_code
      email_code: '',
// turystack:end
// turystack:if sign_up_phone_code
      phone_code: '',
// turystack:end
    },
    resolver: zodResolver(codeValues),
  })
  const refusal = useRefusal({
    clientId,
  })

  async function onSubmit(values: CodeValues) {
    refusal.clear()

// turystack:if company
    let onSignedUp = onSignedIn

    async function submit() {
      const response = await signUp.mutateAsync({
        body: {
          ...details,
          ...values,
          time_zone: browserTimeZone(),
          transaction_id: transactionId,
        },
      })

      if (response.account_existed) {
        onSignedUp = onAccountExisted
      }

      return response
    }

    try {
      await completeSignIn(clientId, submit, (url) => onSignedUp(url))
// turystack:else
    try {
      await completeSignIn(
        clientId,
        () =>
          signUp.mutateAsync({
            body: {
              ...details,
              ...values,
              time_zone: browserTimeZone(),
              transaction_id: transactionId,
            },
          }),
        onSignedIn,
      )
// turystack:end
    } catch (error) {
      refusal.fail(error)
    }
  }

  return (
    <Flex align="stretch" direction="column" gap="md">
      <AuthHeading description={t('description')} title={t('title')} />
      <Flex direction="column" gap="md">
        <RefusalAlert
          message={refusal.message}
          onSignInAgain={refusal.onSignInAgain}
        />
        <Form onSubmit={form.handleSubmit(onSubmit)}>
          {/* turystack:if sign_up_email_code */}
          <Controller
            control={form.control}
            name="email_code"
            render={({ field, fieldState }) => (
              <ContactCodeField
                contact={details.email}
                invalid={fieldState.invalid}
                label={t('email')}
                onChange={field.onChange}
                onRefused={refusal.show}
                onSendAgain={onSendAgain}
                sentCode={sentCodes.email}
                value={field.value}
              />
            )}
          />
          {/* turystack:end */}
          {/* turystack:if sign_up_phone_code */}
          <Controller
            control={form.control}
            name="phone_code"
            render={({ field, fieldState }) => (
              <ContactCodeField
                contact={details.phone}
                invalid={fieldState.invalid}
                label={t('phone')}
                onChange={field.onChange}
                onRefused={refusal.show}
                onSendAgain={onSendAgain}
                sentCode={sentCodes.phone}
                value={field.value}
              />
            )}
          />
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
        <Button block onClick={onBack} variant="link">
          {t('back')}
        </Button>
      </Flex>
    </Flex>
  )
}
