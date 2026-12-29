import { zodResolver } from '@hookform/resolvers/zod'
// turystack:if content_inputs
import { useEffect, useState } from 'react'
// turystack:else
import { useEffect } from 'react'
// turystack:end
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'
import { z } from 'zod'

import { useDataOutcome } from '@turystack/react-hooks'
import {
  // turystack:if !content_inputs
  apiExceptionOf,
  // turystack:end
  isUnexpected,
  useErrorText,
} from '@turystack/react-i18n'
import {
  Alert,
  Button,
  Flex,
  Form,
  // turystack:if !content_inputs
  Input,
  // turystack:end
  Loaded,
  // turystack:if !content_inputs
  Textarea,
  // turystack:end
  toast,
} from '@turystack/react-ui'

import {
  // turystack:if content_inputs
  applicationBaseLocale,
  // turystack:end
  ApplicationReadFailure,
  PermissionPicker,
  permittedOutcomeOf,
  // turystack:if content_inputs
  type RoleTextsDraft,
  RoleTextsFields,
  // turystack:end
  reportError,
  // turystack:if content_inputs
  roleTextsDraftOf,
  roleTextsIssuesOf,
  roleTextsOf,
  // turystack:end
  usePermissionReason,
} from '__SCOPE__/web-ui'
import { useListPermissions } from '@/~sdk/permission/list-permissions'
import { type CreateRoleBody, createRole } from '@/~sdk/role/create-role'
import { createRoleSchema } from '@/~sdk/role/create-role.schema'
import { updateRole } from '@/~sdk/role/update-role'
import type { RoleFormProps } from '@/features/roles/components/role-form/role-form.types'
import { PERMISSION_CATALOGUE_PAGE } from '@/features/roles/support/roles/roles.constants'
// turystack:if workspaces
import { useOrganizationProtected } from '@/hooks/use-organization-protected/use-organization-protected'
// turystack:end

const roleValues = createRoleSchema.extend({
  // turystack:if content_inputs
  texts: z.custom<RoleTextsDraft>(
    (texts) => roleTextsIssuesOf(texts as RoleTextsDraft).length === 0,
  ),
  // turystack:else
  description: createRoleSchema.shape.description.or(z.literal('')),
  // turystack:end
})

type RoleValues = z.infer<typeof roleValues>

type RoleFields = z.input<typeof roleValues>

export function roleOf(values: RoleValues): CreateRoleBody {
  // turystack:if !content_inputs
  const blank = (values.description?.trim() ?? '') === ''
  // turystack:end

  return {
    // turystack:if !content_inputs
    description: blank ? null : values.description,
    // turystack:end
    // turystack:if !content_inputs
    name: values.name,
    // turystack:end
    permissions: values.permissions,
    // turystack:if content_inputs
    texts: roleTextsOf(values.texts),
    // turystack:end
  }
}

export function RoleForm(properties: RoleFormProps) {
  const { onCancel, onDirtyChange, onSaved } = properties
  const t = useTranslations('iam.roles')
  const editing = properties.mode === 'edit' ? properties.role : undefined
  // turystack:if workspaces
  const write = useOrganizationProtected([
  // turystack:else
  const write = usePermissionReason([
  // turystack:end
    editing ? 'console:role.update' : 'console:role.create',
  ])
  const errorText = useErrorText()
  const read = usePermissionReason([
    'console:role.read',
  ])
  const query = useListPermissions(PERMISSION_CATALOGUE_PAGE, {
    enabled: read.enabled,
  })
  const permissions = permittedOutcomeOf(
    read,
    useDataOutcome({
      query,
      select: (page) => page.data,
    }),
  )
  const form = useForm<RoleFields, unknown, RoleValues>({
    defaultValues: {
      // turystack:if content_translation
      // What was written, never a translation of it.
      description: editing?.reference.description ?? '',
      // turystack:end
      // turystack:if !localized_content
      description: editing?.description ?? '',
      // turystack:end
      // turystack:if content_translation
      name: editing?.reference.name ?? '',
      // turystack:end
      // turystack:if !localized_content
      name: editing?.name ?? '',
      // turystack:end
      permissions: (editing?.permissions ?? []) as RoleValues['permissions'],
      // turystack:if content_inputs
      texts: roleTextsDraftOf(editing?.texts),
      // turystack:end
    },
    resolver: zodResolver(roleValues),
  })
  // turystack:if content_inputs
  const [language, setLanguage] = useState(applicationBaseLocale)
  const { errors, isDirty, isSubmitted } = form.formState
  // turystack:else
  const { errors, isDirty } = form.formState
  // turystack:end

  useEffect(() => {
    onDirtyChange?.(isDirty)
  }, [
    isDirty,
    onDirtyChange,
  ])

  async function onSubmit(values: RoleValues) {
    try {
      const roleSaved = editing
        ? await updateRole.fetch({
            body: roleOf(values),
            role_id: editing.role_id,
          })
        : await createRole.fetch({
            body: roleOf(values),
          })

      onSaved?.(roleSaved)
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
        toast.error(t('notSaved'), {
          description: errorText(error),
        })

        return
      }

      // turystack:if content_inputs
      form.setError('root', {
      // turystack:else
      const code = apiExceptionOf(error)?.code ?? ''

      form.setError(code === 'iam.role_already_exists' ? 'name' : 'root', {
      // turystack:end
        message: errorText(error),
        type: 'server',
      })
    }
  }

  // turystack:if content_inputs
  // Opens the first language with something missing, so the reason is on screen.
  function handleInvalid() {
    const [issue] = roleTextsIssuesOf(form.getValues('texts'))

    if (issue) {
      setLanguage(issue.locale)
    }
  }
  // turystack:else
  function nameError(): string | undefined {
    const error = errors.name

    if (!error) {
      return undefined
    }

    return error.type === 'server' ? error.message : t('nameRequired')
  }
  // turystack:end

  return (
    <Flex direction="column" gap="md">
      {errors.root ? (
        <Alert variant="destructive">
          <Alert.Description>{errors.root.message}</Alert.Description>
        </Alert>
      ) : null}
      {/* turystack:if content_inputs */}
      <Form onSubmit={form.handleSubmit(onSubmit, handleInvalid)}>
      {/* turystack:else */}
      <Form onSubmit={form.handleSubmit(onSubmit)}>
      {/* turystack:end */}
        {/* turystack:if content_inputs */}
        <Controller
          control={form.control}
          name="texts"
          render={({ field }) => (
            <RoleTextsFields
              language={language}
              onChange={field.onChange}
              onLanguageChange={setLanguage}
              showIssues={isSubmitted}
              texts={field.value}
            />
          )}
        />
        {/* turystack:else */}
        <Form.Field
          description={t('nameHint')}
          error={nameError()}
          label={t('name')}
          tooltip={t('nameTooltip')}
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
        <Form.Field
          description={t('descriptionHint')}
          error={errors.description ? t('descriptionTooLong') : undefined}
          label={t('descriptionLabel')}
        >
          <Controller
            control={form.control}
            name="description"
            render={({ field }) => (
              <Textarea
                name={field.name}
                onBlur={field.onBlur}
                onChange={field.onChange}
                placeholder={t('descriptionPlaceholder')}
                rows={2}
                value={field.value ?? ''}
              />
            )}
          />
        </Form.Field>
        {/* turystack:end */}
        <Form.Field
          description={t('permissionsHint')}
          label={t('permissions')}
          tooltip={t('permissionsTooltip')}
        >
          <Loaded
            errorSection={
              permissions.status === 'error' ? (
                <ApplicationReadFailure
                  error={permissions.error}
                  onRetry={permissions.retry}
                />
              ) : undefined
            }
            loadingRows={2}
            outcome={permissions}
            size="sm"
          >
            {(catalogue) => (
              <Controller
                control={form.control}
                name="permissions"
                render={({ field }) => (
                  <PermissionPicker
                    granted={field.value}
                    onGrantedChange={field.onChange}
                    permissions={catalogue}
                    saved={editing?.permissions ?? []}
                  />
                )}
              />
            )}
          </Loaded>
        </Form.Field>
        <Flex gap="sm" justify="end" wrap="wrap">
          <Button onClick={onCancel} variant="ghost">
            {t('cancel')}
          </Button>
          <Button
            disabledReason={
              write.reason ??
              (editing ? errorText.reasonOf(editing.can.update) : undefined)
            }
            loading={write.loading || form.formState.isSubmitting}
            type="submit"
          >
            {editing ? t('save') : t('create')}
          </Button>
        </Flex>
      </Form>
    </Flex>
  )
}
