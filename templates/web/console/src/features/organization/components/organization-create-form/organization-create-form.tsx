// turystack:file-if !company_invite_only
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'
import type { z } from 'zod'

import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { Alert, Button, Flex, Form, Input, toast } from '@turystack/react-ui'

import { reportError } from '__SCOPE__/web-ui'
import { createOrganization } from '@/~sdk/organization/create-organization'
import { createOrganizationSchema } from '@/~sdk/organization/create-organization.schema'
import type { OrganizationCreateFormProps } from '@/features/organization/components/organization-create-form/organization-create-form.types'

type OrganizationValues = z.infer<typeof createOrganizationSchema>

export function OrganizationCreateForm({
  onCancel,
  onCreated,
  onDirtyChange,
}: OrganizationCreateFormProps) {
  const t = useTranslations('iam.organization')
  const errorText = useErrorText()
  const form = useForm<OrganizationValues>({
    defaultValues: {
      name: '',
    },
    resolver: zodResolver(createOrganizationSchema),
  })
  const { errors, isDirty } = form.formState

  useEffect(() => {
    onDirtyChange(isDirty)
  }, [
    isDirty,
    onDirtyChange,
  ])

  async function onSubmit(values: OrganizationValues) {
    try {
      const organizationCreated = await createOrganization.fetch({
        body: values,
      })

      form.reset(values)
      await onCreated(organizationCreated)
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
        toast.error(t('notCreated'), {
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
                autoComplete="organization"
                name={field.name}
                onBlur={field.onBlur}
                onChange={field.onChange}
                placeholder={t('namePlaceholder')}
                value={field.value}
              />
            )}
          />
        </Form.Field>
        <Flex gap="sm" justify="end">
          <Button onClick={onCancel} variant="ghost">
            {t('cancel')}
          </Button>
          <Button loading={form.formState.isSubmitting} type="submit">
            {t('create')}
          </Button>
        </Flex>
      </Form>
    </Flex>
  )
}
