// turystack:file-if customer_by_team
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'
import type { z } from 'zod'

import {
  apiExceptionOf,
  isUnexpected,
  useErrorText,
} from '@turystack/react-i18n'
import {
  Alert,
  Button,
  Flex,
  Form,
  Input,
  toast,
} from '@turystack/react-ui'

import {
  // turystack:if phone_required
  PhoneNumberInput,
  // turystack:end
  reportError,
} from '__SCOPE__/web-ui'
import { createUser } from '@/~sdk/user/create-user'
import { createUserSchema } from '@/~sdk/user/create-user.schema'
import type { UserCreateFormProps } from '@/features/users/components/user-create-form/user-create-form.types'

type UserValues = z.infer<typeof createUserSchema>

export function UserCreateForm({
  onCancel,
  onCreated,
  onDirtyChange,
}: UserCreateFormProps) {
  const t = useTranslations('iam.people.newCustomer')
  const errorText = useErrorText()
  const form = useForm<UserValues>({
    defaultValues: {
      // turystack:if email_required
      email: '',
      // turystack:end
      name: '',
      // turystack:if phone_required
      phone: '',
      // turystack:end
    },
    resolver: zodResolver(createUserSchema),
  })
  const { errors, isDirty: userDirty } = form.formState

  // The container guards its close on it: leaving with changes asks first.
  useEffect(() => {
    onDirtyChange?.(userDirty)
  }, [
    onDirtyChange,
    userDirty,
  ])

  async function onSubmit(values: UserValues) {
    try {
      const userCreated = await createUser.fetch({
        body: values,
      })

      onCreated?.(userCreated)
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
        toast.error(t('notCreated'), {
          description: errorText(error),
        })

        return
      }

      form.setError(fieldOf(apiExceptionOf(error)?.code), {
        message: errorText(error),
        type: 'server',
      })
    }
  }

  return (
    <Flex direction="column" gap="md">
      {errors.root ? (
        <Alert variant="destructive">
          <Alert.Description>{errors.root.message}</Alert.Description>
        </Alert>
      ) : null}
      <Form onSubmit={form.handleSubmit(onSubmit)}>
        <Form.Field
          error={errors.name ? t('nameRequired') : undefined}
          label={t('name')}
        >
          <Controller
            control={form.control}
            name="name"
            render={({ field }) => (
              <Input
                autoComplete="off"
                name={field.name}
                onBlur={field.onBlur}
                onChange={field.onChange}
                placeholder={t('namePlaceholder')}
                value={field.value}
              />
            )}
          />
        </Form.Field>
        {/* turystack:if email_required */}
        <Form.Field
          error={contactError(errors.email, t('emailInvalid'))}
          label={t('email')}
        >
          <Controller
            control={form.control}
            name="email"
            render={({ field }) => (
              <Input
                autoComplete="off"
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
        {/* turystack:if phone_required */}
        <Form.Field
          error={contactError(errors.phone, t('phone.invalid'))}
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
        <Flex gap="sm" justify="end" wrap="wrap">
          <Button onClick={onCancel} variant="ghost">
            {t('cancel')}
          </Button>
          <Button loading={form.formState.isSubmitting} type="submit">
            {t('submit')}
          </Button>
        </Flex>
      </Form>
    </Flex>
  )
}

function contactError(
  error: { message?: string; type?: string | number } | undefined,
  invalid: string,
): string | undefined {
  if (!error) {
    return undefined
  }

  return error.type === 'server' ? error.message : invalid
}

/** The field a refusal is about: a contact another account holds. */
// turystack:if email_required && phone_required
function fieldOf(code: string | undefined): 'email' | 'phone' | 'root' {
  if (code === 'iam.email_taken') {
    return 'email'
  }

  return code === 'iam.phone_taken' ? 'phone' : 'root'
}
// turystack:end
// turystack:if email_required && !phone_required
function fieldOf(code: string | undefined): 'email' | 'root' {
  return code === 'iam.email_taken' ? 'email' : 'root'
}
// turystack:end
// turystack:if !email_required
function fieldOf(code: string | undefined): 'phone' | 'root' {
  return code === 'iam.phone_taken' ? 'phone' : 'root'
}
// turystack:end
