// turystack:if account_form
import { zodResolver } from '@hookform/resolvers/zod'
// turystack:end
// turystack:if account_form && phone_required && invite_to_email || account_form && invitation_email || invitation_code
import { useState } from 'react'
// turystack:end
// turystack:if account_form
import { Controller, useForm } from 'react-hook-form'
// turystack:end
import { useTranslations } from 'use-intl'
// turystack:if account_form
import type { z } from 'zod'
// turystack:end

// turystack:if account_form
import { useDataOutcome, useDisclosure } from '@turystack/react-hooks'
// turystack:else
import { useDataOutcome } from '@turystack/react-hooks'
// turystack:end
import {
  apiExceptionOf,
  useDataOutcomeConfig,
  useErrorText,
} from '@turystack/react-i18n'
import {
  Badge,
  Button,
  DateText,
  Flex,
// turystack:if account_form
  Form,
  Input,
// turystack:end
  Loaded,
// turystack:if invitation_code
  OTPInput,
// turystack:end
// turystack:if sign_in_password
  PasswordInput,
// turystack:end
  Separator,
  Typography,
  Unavailable,
} from '@turystack/react-ui'

// turystack:if account_form
import { browserTimeZone } from '@/support/browser-time-zone/browser-time-zone'

// turystack:end
// turystack:if !company
import { brand } from '__SCOPE__/brand'
// turystack:end
import {
  ApplicationReadFailure,
  IAM_DENIAL_CODES,
  // turystack:if !localized_content
  useRoleText,
  // turystack:end
} from '__SCOPE__/web-ui'
// turystack:if account_form
import {
  type AcceptInvitationBody,
  useAcceptInvitation,
} from '@/~sdk/invitation/accept-invitation'
import { acceptInvitationSchema } from '@/~sdk/invitation/accept-invitation.schema'
// turystack:end
import { useGetInvitation } from '@/~sdk/invitation/get-invitation'
// turystack:if invitation_code
import { useSendCode } from '@/~sdk/session/send-code'
// turystack:end
import type { InvitationPreview } from '@/~sdk/types/invitation-preview'
// turystack:if account_form && invitation_email
import { UserEmailForm } from '@/features/email/components/user-email-form/user-email-form'
import type { UserEmail } from '@/features/email/components/user-email-form/user-email-form.types'
// turystack:end
// turystack:if account_form && phone_required && invite_to_email
import { UserPhoneForm } from '@/features/phone/components/user-phone-form/user-phone-form'
import type { UserPhone } from '@/features/phone/components/user-phone-form/user-phone-form.types'
// turystack:end
import type {
  InvitationAcceptanceProps,
  InvitationAccountProps,
  InvitationContextProps,
// turystack:if company
  InvitationContinueButtonProps,
// turystack:end
} from '@/features/invitation/components/invitation-acceptance/invitation-acceptance.types'
// turystack:if invite_link
import { InvitationContactProof } from '@/features/invitation/components/invitation-contact-proof/invitation-contact-proof'
// turystack:end
// turystack:if sign_in_social
import { SocialSignInButtons } from '@/features/social-sign-in/components/social-sign-in-buttons/social-sign-in-buttons'
// turystack:end
// turystack:if account_form
import { invitationHint } from '@/support/invitation-hint/invitation-hint'
import { useCompleteSignIn } from '@/hooks/use-complete-sign-in/use-complete-sign-in'
import { useRefusal } from '@/hooks/use-refusal/use-refusal'
// turystack:end
// turystack:if invitation_code
import { useSentCode } from '@/hooks/use-sent-code/use-sent-code'
// turystack:end
import { AuthHeading } from '@/ui/auth-heading/auth-heading'
// turystack:if account_form && invitation_identifier
import { IdentifierField } from '@/ui/identifier-field/identifier-field'
// turystack:end
// turystack:if account_form
import { RefusalAlert } from '@/ui/refusal-alert/refusal-alert'
// turystack:end

const CLOSED = 'iam.invitation_not_acceptable'

// turystack:if invitation_code
const CODE_PATTERN = [
  3,
  3,
]

// turystack:end
// turystack:if account_form
const newAccountValues = acceptInvitationSchema
  .pick({
    name: true,
// turystack:if sign_in_password
    password: true,
// turystack:end
  })
  .required()

// turystack:if invitation_identifier
const existingAccountValues = acceptInvitationSchema
  .pick({
// turystack:if invitation_code
    code: true,
// turystack:end
    identifier: true,
// turystack:if sign_in_password
    password: true,
// turystack:end
  })
  .required({
    identifier: true,
  })
// turystack:else
const existingAccountValues = acceptInvitationSchema.pick({
// turystack:if invitation_code
  code: true,
// turystack:end
// turystack:if sign_in_password
  password: true,
// turystack:end
})
// turystack:end

type NewAccountValues = z.infer<typeof newAccountValues>

type ExistingAccountValues = z.infer<typeof existingAccountValues>

function useAccept({
  clientId,
  onAccepted,
  token,
  transactionId,
}: Omit<InvitationAccountProps, 'preview'>) {
  const acceptInvitation = useAcceptInvitation()
  const completeSignIn = useCompleteSignIn()
  const refusal = useRefusal({
    clientId,
    loginHint: invitationHint(token),
  })

  // turystack:if phone_required && invite_to_email || invitation_email
  async function send(
    input: Omit<AcceptInvitationBody, 'time_zone' | 'token' | 'transaction_id'>,
  ) {
    await completeSignIn(
      clientId,
      () =>
        acceptInvitation.mutateAsync({
          body: {
            ...input,
            time_zone: browserTimeZone(),
            token,
            transaction_id: transactionId,
          },
        }),
      onAccepted,
    )
  }

  async function accept(input: Parameters<typeof send>[0]) {
    refusal.clear()

    try {
      await send(input)
    } catch (error) {
      refusal.fail(error)
    }
  }
  // turystack:else
  async function accept(
    input: Omit<AcceptInvitationBody, 'time_zone' | 'token' | 'transaction_id'>,
  ) {
    refusal.clear()

    try {
      await completeSignIn(
        clientId,
        () =>
          acceptInvitation.mutateAsync({
            body: {
              ...input,
              time_zone: browserTimeZone(),
              token,
              transaction_id: transactionId,
            },
          }),
        onAccepted,
      )
    } catch (error) {
      refusal.fail(error)
    }
  }
  // turystack:end

  return {
    accept,
    refusal,
    // turystack:if phone_required && invite_to_email || invitation_email
    send,
    // turystack:end
  }
}

function InvitationNewAccount(properties: InvitationAccountProps) {
  const t = useTranslations('iam.invitation')
  // turystack:if phone_required && invite_to_email || invitation_email
  const tStep = useTranslations('iam.__OTHER_CONTACT__')
  // turystack:end
  const form = useForm<NewAccountValues>({
    defaultValues: {
      name: '',
// turystack:if sign_in_password
      password: '',
// turystack:end
    },
    resolver: zodResolver(newAccountValues),
  })
  const { errors } = form.formState
  // turystack:if phone_required && invite_to_email || invitation_email
  const [details, setDetails] = useState<NewAccountValues>()
  // turystack:if invite_to_email && invite_to_phone && phone_required && !invitation_email || invite_to_email && invite_to_phone && !phone_required && invitation_email
  const { accept, refusal, send } = useAccept(properties)
  // turystack:else
  const { refusal, send } = useAccept(properties)
  // turystack:end
  // turystack:if invite_to_email && invite_to_phone && phone_required && !invitation_email
  const complete = properties.preview.phone !== null
  // turystack:end
  // turystack:if invite_to_email && invite_to_phone && !phone_required && invitation_email
  const complete = properties.preview.email !== null
  // turystack:end

  // turystack:if invite_to_email && invite_to_phone && phone_required && invitation_email
  async function handleContact(contact: UserEmail | UserPhone) {
  // turystack:end
  // turystack:if phone_required && invite_to_email && !invitation_email
  async function handleContact(contact: UserPhone) {
  // turystack:end
  // turystack:if invitation_email && !phone_required || invitation_email && !invite_to_email
  async function handleContact(contact: UserEmail) {
  // turystack:end
    await send({
      ...details,
      ...contact,
    })
  }

  // turystack:if invite_to_email && invite_to_phone && phone_required && !invitation_email || invite_to_email && invite_to_phone && !phone_required && invitation_email
  // The link may already have proved every contact the account needs.
  async function handleDetails(values: NewAccountValues) {
    if (complete) {
      await accept(values)
    } else {
      setDetails(values)
    }
  }

  // turystack:end
  function handleBack() {
    setDetails(undefined)
  }

  // turystack:if invite_to_email && invite_to_phone && phone_required && invitation_email
  if (details !== undefined && properties.preview.phone !== null) {
    return (
      <UserEmailForm
        clientId={properties.clientId}
        loginHint={invitationHint(properties.token)}
        onBack={handleBack}
        onSubmit={handleContact}
        // turystack:if invitation_email_code
        transactionId={properties.transactionId}
        // turystack:end
      />
    )
  }

  // turystack:end
  if (details !== undefined) {
    return (
      // turystack:if phone_required && invite_to_email
      <UserPhoneForm
        clientId={properties.clientId}
        loginHint={invitationHint(properties.token)}
        onBack={handleBack}
        onSubmit={handleContact}
        // turystack:if sign_up_phone_code
        transactionId={properties.transactionId}
        // turystack:end
      />
      // turystack:else
      <UserEmailForm
        clientId={properties.clientId}
        loginHint={invitationHint(properties.token)}
        onBack={handleBack}
        onSubmit={handleContact}
        // turystack:if invitation_email_code
        transactionId={properties.transactionId}
        // turystack:end
      />
      // turystack:end
    )
  }
  // turystack:else
  const { accept, refusal } = useAccept(properties)
  // turystack:end

  return (
    <Flex direction="column" gap="md">
      <RefusalAlert
        message={refusal.message}
        onSignInAgain={refusal.onSignInAgain}
      />
      {/* turystack:if invite_to_email && invite_to_phone && phone_required && invitation_email || phone_required && invite_to_email && !invite_to_phone || invitation_email && !invite_to_email */}
      <Form onSubmit={form.handleSubmit(setDetails)}>
      {/* turystack:end */}
      {/* turystack:if invite_to_email && invite_to_phone && phone_required && !invitation_email || invite_to_email && invite_to_phone && !phone_required && invitation_email */}
      <Form onSubmit={form.handleSubmit(handleDetails)}>
      {/* turystack:end */}
      {/* turystack:if !phone_required && !invitation_email || !invite_to_email && !invitation_email */}
      <Form onSubmit={form.handleSubmit(accept)}>
      {/* turystack:end */}
        <Form.Field
          error={errors.name ? t('nameInvalid') : undefined}
          label={t('name')}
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
                placeholder={t('namePlaceholder')}
                value={field.value}
              />
            )}
          />
        </Form.Field>
{/* turystack:if sign_in_password */}
        <Form.Field
          error={errors.password ? t('passwordHint') : undefined}
          label={t('newPassword')}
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
                placeholder={t('newPasswordPlaceholder')}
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
          {/* turystack:if invite_to_email && invite_to_phone && phone_required && invitation_email || phone_required && invite_to_email && !invite_to_phone || invitation_email && !invite_to_email */}
          {tStep('submit')}
          {/* turystack:end */}
          {/* turystack:if invite_to_email && invite_to_phone && phone_required && !invitation_email || invite_to_email && invite_to_phone && !phone_required && invitation_email */}
          {complete ? t('create') : tStep('submit')}
          {/* turystack:end */}
          {/* turystack:if !phone_required && !invitation_email || !invite_to_email && !invitation_email */}
          {t('create')}
          {/* turystack:end */}
        </Button>
      </Form>
    </Flex>
  )
}

// turystack:if sign_in_password && invitation_code
function InvitationExistingAccount(properties: InvitationAccountProps) {
  const t = useTranslations('iam.invitation')
  const tApp = useTranslations('app')
  const requestCode = useSendCode()
  const [byCode, setByCode] = useState(false)
  const [sending, setSending] = useState(false)
  const countdown = useSentCode()
  const form = useForm<ExistingAccountValues>({
    // turystack:if invitation_identifier
    defaultValues: {
      identifier: __INVITED_IDENTIFIER__,
    },
    // turystack:end
    resolver: zodResolver(existingAccountValues),
  })
  const { errors } = form.formState
  const { accept, refusal } = useAccept(properties)

  async function onSubmit(values: ExistingAccountValues) {
    if (byCode ? !values.code : !values.password) {
      form.setError(byCode ? 'code' : 'password', {
        type: 'required',
      })

      return
    }

    await accept(
      byCode
        ? {
            code: values.code,
            // turystack:if invitation_identifier
            identifier: values.identifier,
            // turystack:end
          }
        : {
            // turystack:if invitation_identifier
            identifier: values.identifier,
            // turystack:end
            password: values.password,
          },
    )
  }

  async function sendCode(): Promise<boolean> {
    setSending(true)
    refusal.clear()

    try {
      const sent = await requestCode.mutateAsync({
        body: {
          // turystack:if invitation_identifier
          identifier: form.getValues('identifier'),
          // turystack:else
          __IDENTIFIER__: __INVITED_ADDRESS__,
          // turystack:end
          purpose: 'sign_in',
          // turystack:if sign_up_code
          transaction_id: properties.transactionId,
          // turystack:end
        },
      })
      countdown.restart(sent)

      return true
    } catch (error) {
      refusal.show(error)
      countdown.hold(error)

      return false
    } finally {
      setSending(false)
    }
  }

  async function handleUseCode() {
    form.clearErrors()
    // turystack:if invitation_identifier

    const identified = await form.trigger('identifier')

    if (!identified) {
      return
    }
    // turystack:end

    const went = await sendCode()

    if (went) {
      form.resetField('password')
      setByCode(true)
    }
  }

  async function handleResend() {
    await sendCode()
  }

  function handleUsePassword() {
    form.clearErrors()
    refusal.clear()
    form.resetField('code')
    setByCode(false)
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
        {/* turystack:if invitation_identifier */}
        {byCode ? null : (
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
        )}
        {/* turystack:end */}
        {byCode ? (
          <Form.Field
            description={t('codeSent', {
              // turystack:if invitation_identifier
              identifier: form.getValues('identifier'),
              // turystack:else
              __IDENTIFIER__: __INVITED_ADDRESS__,
              // turystack:end
            })}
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
                  value={field.value ?? ''}
                />
              )}
            />
          </Form.Field>
        ) : (
          <Form.Field
            error={errors.password ? t('passwordRequired') : undefined}
            label={t('password')}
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
                  placeholder={t('passwordPlaceholder')}
                  value={field.value ?? ''}
                />
              )}
            />
          </Form.Field>
        )}
        <Button
          block
          disabledReason={refusal.reason}
          loading={form.formState.isSubmitting}
          type="submit"
        >
          {t('join')}
        </Button>
      </Form>
      {byCode ? (
        <Flex gap="sm" justify="between" wrap="wrap">
          <Button
            disabled={countdown.waiting}
            loading={sending}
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
          <Button onClick={handleUsePassword} size="sm" variant="link">
            {t('usePassword')}
          </Button>
        </Flex>
      ) : (
        <Button
          block
          loading={sending}
          onClick={handleUseCode}
          size="sm"
          variant="link"
        >
          {t('useCode')}
        </Button>
      )}
    </Flex>
  )
}

// turystack:end
// turystack:if sign_in_password && !invitation_code
function InvitationExistingAccount(properties: InvitationAccountProps) {
  const t = useTranslations('iam.invitation')
  const form = useForm<ExistingAccountValues>({
// turystack:if invitation_identifier
    defaultValues: {
      identifier: __INVITED_IDENTIFIER__,
    },
// turystack:end
    resolver: zodResolver(existingAccountValues),
  })
  const { errors } = form.formState
  const { accept, refusal } = useAccept(properties)

  async function onSubmit(values: ExistingAccountValues) {
    if (!values.password) {
      form.setError('password', {
        type: 'required',
      })

      return
    }

    await accept(values)
  }

  return (
    <Flex direction="column" gap="md">
      <RefusalAlert
        message={refusal.message}
        onSignInAgain={refusal.onSignInAgain}
      />
      <Form onSubmit={form.handleSubmit(onSubmit)}>
{/* turystack:if invitation_identifier */}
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
{/* turystack:end */}
        <Form.Field
          error={errors.password ? t('passwordRequired') : undefined}
          label={t('password')}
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
                placeholder={t('passwordPlaceholder')}
                value={field.value ?? ''}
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
          {t('join')}
        </Button>
      </Form>
    </Flex>
  )
}

// turystack:end
// turystack:if !sign_in_password && invitation_code
function InvitationExistingAccount(properties: InvitationAccountProps) {
  const t = useTranslations('iam.invitation')
  const tApp = useTranslations('app')
  const requestCode = useSendCode()
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)
  const countdown = useSentCode()
  const form = useForm<ExistingAccountValues>({
// turystack:if invitation_identifier
    defaultValues: {
      identifier: __INVITED_IDENTIFIER__,
    },
// turystack:end
    resolver: zodResolver(existingAccountValues),
  })
  const { errors } = form.formState
  const { accept, refusal } = useAccept(properties)

  async function onSubmit(values: ExistingAccountValues) {
    if (!sent) {
      await sendCode()

      return
    }

    if (!values.code) {
      form.setError('code', {
        type: 'required',
      })

      return
    }

    await accept(values)
  }

  async function sendCode() {
    setSending(true)
    refusal.clear()

    try {
      const dispatch = await requestCode.mutateAsync({
        body: {
          // turystack:if invitation_identifier
          identifier: form.getValues('identifier'),
          // turystack:else
          __IDENTIFIER__: __INVITED_ADDRESS__,
          // turystack:end
          purpose: 'sign_in',
          // turystack:if sign_up_code
          transaction_id: properties.transactionId,
          // turystack:end
        },
      })
      countdown.restart(dispatch)
      setSent(true)
    } catch (error) {
      refusal.show(error)
      countdown.hold(error)
    } finally {
      setSending(false)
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
{/* turystack:if invitation_identifier */}
        {sent ? null : (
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
        )}
{/* turystack:end */}
        {sent ? (
          <Form.Field
            description={t('codeSent', {
              // turystack:if invitation_identifier
              identifier: form.getValues('identifier'),
              // turystack:else
              __IDENTIFIER__: __INVITED_ADDRESS__,
              // turystack:end
            })}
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
                  value={field.value ?? ''}
                />
              )}
            />
          </Form.Field>
        ) : null}
        <Button
          block
          disabledReason={refusal.reason}
          loading={form.formState.isSubmitting}
          type="submit"
        >
          {sent ? t('join') : t('useCode')}
        </Button>
      </Form>
      {sent ? (
        <Button
          disabled={countdown.waiting}
          loading={sending}
          onClick={sendCode}
          size="sm"
          variant="link"
        >
          {countdown.waiting
            ? t('resendIn', {
                time: countdown.time,
              })
            : t('resend')}
        </Button>
      ) : null}
    </Flex>
  )
}

// turystack:end
// turystack:end
// turystack:if account_form
// The link never says whether the address already has an account: the person does.
function InvitationAccount(properties: InvitationAccountProps) {
  const t = useTranslations('iam.invitation')
  const existing = useDisclosure()

  return (
    <Flex direction="column" gap="md">
{/* turystack:if sign_in_social */}
      <SocialSignInButtons
        clientId={properties.clientId}
        invitationToken={properties.token}
// turystack:if sign_in_apple
        onSignedIn={properties.onAccepted}
// turystack:end
        transactionId={properties.transactionId}
      />
{/* turystack:end */}
      {existing.value ? (
        <InvitationExistingAccount {...properties} />
      ) : (
        <InvitationNewAccount {...properties} />
      )}
      <Separator />
      <Button block onClick={existing.toggle} variant="outline">
        {existing.value ? t('newAccount') : t('haveAccount')}
      </Button>
    </Flex>
  )
}

// turystack:else
function InvitationAccount(properties: InvitationAccountProps) {
  return (
    <SocialSignInButtons
      clientId={properties.clientId}
      invitationToken={properties.token}
// turystack:if sign_in_apple
      onSignedIn={properties.onAccepted}
// turystack:end
      transactionId={properties.transactionId}
    />
  )
}

// turystack:end
function InvitationContext({ preview }: InvitationContextProps) {
  const t = useTranslations('iam.invitation')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end

  return (
    <Flex direction="column" gap="sm">
      <Typography component="p" size="sm">
        {t('joining')}
      </Typography>
      <Typography component="p" size="lg" weight="semibold">
        {/* turystack:if workspaces */}
        {preview.workspace
          ? `${preview.organization.name} · ${preview.workspace.name}`
          : preview.organization.name}
        {/* turystack:end */}
        {/* turystack:if company && !workspaces */}
        {preview.organization.name}
        {/* turystack:end */}
        {/* turystack:if !company */}
        {t('team', {
          brand: brand.name,
        })}
        {/* turystack:end */}
      </Typography>
      <Flex align="center" gap="sm" wrap="wrap">
        <Typography component="span" size="sm" variant="muted">
          {t('as')}
        </Typography>
        {/* turystack:if localized_content */}
        <Badge>{preview.role.name}</Badge>
        {/* turystack:else */}
        <Badge>{nameOf(preview.role)}</Badge>
        {/* turystack:end */}
      </Flex>
      <Typography component="p" size="sm" variant="muted">
        {t('sentTo', {
          // turystack:if invite_link && invite_to_email && invite_to_phone
          contact: preview.email ?? preview.phone ?? preview.destination ?? '',
          // turystack:end
          // turystack:if invite_link && invite_to_email && !invite_to_phone
          contact: preview.email ?? preview.destination ?? '',
          // turystack:end
          // turystack:if invite_link && invite_to_phone && !invite_to_email
          contact: preview.phone ?? preview.destination ?? '',
          // turystack:end
          // turystack:if !invite_link && invite_to_email && invite_to_phone
          contact: preview.email ?? preview.phone ?? '',
          // turystack:end
          // turystack:if !invite_link && invite_to_email && !invite_to_phone
          contact: preview.email,
          // turystack:end
          // turystack:if !invite_link && invite_to_phone && !invite_to_email
          contact: preview.phone,
          // turystack:end
        })}{' '}
        {t('expires')}{' '}
        <DateText
          inheritColor
          size="inherit"
          value={preview.expires_at}
          variant="timestamp"
        />
      </Typography>
      <Separator />
    </Flex>
  )
}

// turystack:if company
function InvitationContinueButton({
  kind,
  onContinue,
}: InvitationContinueButtonProps) {
  const t = useTranslations('iam.invitation')

  function handleContinue() {
    onContinue(kind)
  }

  return (
    <Button block onClick={handleContinue}>
      {t('continue')}
    </Button>
  )
}

// turystack:end
export function InvitationAcceptance({
  clientId,
// turystack:if account_form || sign_in_apple
  onAccepted,
// turystack:end
  onContinue,
// turystack:if invite_link
  onProved,
// turystack:end
  token,
  transactionId,
}: InvitationAcceptanceProps) {
  const t = useTranslations('iam.invitation')
  const errorText = useErrorText()
  const config = useDataOutcomeConfig({
    denialCodes: IAM_DENIAL_CODES,
  })
  const query = useGetInvitation(
    {
      headers: {
        'invitation-token': token,
      },
    },
    {
      enabled: token !== '',
      staleTime: Number.POSITIVE_INFINITY,
    },
  )
  const outcome = useDataOutcome<InvitationPreview>({
    denied: (error) => {
      const closed = apiExceptionOf(error)?.code === CLOSED

      return closed ? errorText(error) : config.denied(error)
    },
    empty: () => false,
    query,
  })

  if (!token) {
    return (
      <Unavailable
        headingLevel={1}
        reason={t('noToken')}
        title={t('unavailable')}
      />
    )
  }

  return (
    <Flex align="stretch" direction="column" gap="md">
      <AuthHeading description={t('description')} title={t('title')} />
      <Loaded
        deniedSection={
          outcome.status === 'denied' ? (
            <Unavailable
              reason={outcome.reason}
              size="sm"
              title={t('unavailable')}
              variant="plain"
            />
          ) : undefined
        }
        errorSection={
          outcome.status === 'error' ? (
            <ApplicationReadFailure
              error={outcome.error}
              onRetry={outcome.retry}
            />
          ) : undefined
        }
        outcome={outcome}
        size="sm"
      >
        {(preview) => (
          <Flex direction="column" gap="md">
            <InvitationContext preview={preview} />
            {/* turystack:if invite_link */}
            {preview.destination === null ? null : (
              <InvitationContactProof
                clientId={clientId}
                destination={preview.destination}
                onProved={onProved}
                token={token}
              />
            )}
            {preview.destination === null && transactionId === '' ? (
// turystack:if company
              <InvitationContinueButton
                kind={preview.organization.kind}
                onContinue={onContinue}
              />
// turystack:else
              <Button block onClick={onContinue}>
                {t('continue')}
              </Button>
// turystack:end
            ) : null}
            {preview.destination === null && transactionId !== '' ? (
              <InvitationAccount
                clientId={clientId}
// turystack:if account_form || sign_in_apple
                onAccepted={onAccepted}
// turystack:end
// turystack:if account_form
                preview={preview}
// turystack:end
                token={token}
                transactionId={transactionId}
              />
            ) : null}
            {/* turystack:else */}
            {transactionId === '' ? (
// turystack:if company
              <InvitationContinueButton
                kind={preview.organization.kind}
                onContinue={onContinue}
              />
// turystack:else
              <Button block onClick={onContinue}>
                {t('continue')}
              </Button>
// turystack:end
            ) : (
              <InvitationAccount
                clientId={clientId}
// turystack:if account_form || sign_in_apple
                onAccepted={onAccepted}
// turystack:end
// turystack:if account_form
                preview={preview}
// turystack:end
                token={token}
                transactionId={transactionId}
              />
            )}
            {/* turystack:end */}
          </Flex>
        )}
      </Loaded>
    </Flex>
  )
}
