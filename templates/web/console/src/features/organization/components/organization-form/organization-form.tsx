import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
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
  // turystack:if workspaces
  SegmentedControl,
  // turystack:end
  toast,
} from '@turystack/react-ui'

import {
  reportError,
  // turystack:if !workspaces
  usePermissionReason,
  // turystack:end
} from '__SCOPE__/web-ui'
import { getOrganization } from '@/~sdk/organization/get-organization'
import { updateOrganization } from '@/~sdk/organization/update-organization'
import { updateOrganizationSchema } from '@/~sdk/organization/update-organization.schema'
// turystack:if workspaces
import type {
  OrganizationFormProps,
  WorkspaceMode,
} from '@/features/organization/components/organization-form/organization-form.types'
// turystack:else
import type { OrganizationFormProps } from '@/features/organization/components/organization-form/organization-form.types'
// turystack:end
// turystack:if workspaces
import { useOrganizationProtected } from '@/hooks/use-organization-protected/use-organization-protected'
// turystack:end

const organizationValues = updateOrganizationSchema.required()

type OrganizationValues = z.infer<typeof organizationValues>

const FIELD_OF: Record<string, keyof OrganizationValues> = {
  // turystack:if workspaces
  'iam.single_workspace_organization': 'workspace_mode',
  // turystack:end
  'iam.slug_taken': 'slug',
}

// turystack:if workspaces
const MODES: WorkspaceMode[] = [
  'single',
  'multi',
]

// turystack:end
export function OrganizationForm({
  onCancel,
  onDirtyChange,
  onSaved,
  organization,
}: OrganizationFormProps) {
  const t = useTranslations('iam.organization')
  // turystack:if workspaces
  const update = useOrganizationProtected([
  // turystack:else
  const update = usePermissionReason([
  // turystack:end
    'console:organization.update',
  ])
  const errorText = useErrorText()
  const queryClient = useQueryClient()
  const form = useForm<OrganizationValues>({
    defaultValues: {
      name: organization.name,
      slug: organization.slug,
      // turystack:if workspaces
      workspace_mode: organization.workspace_mode,
      // turystack:end
    },
    resolver: zodResolver(organizationValues),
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
      const organizationUpdated = await updateOrganization.fetch({
        body: values,
        organization_id: organization.organization_id,
      })

      queryClient.setQueryData(
        getOrganization.key({
          organization_id: organizationUpdated.organization_id,
        }),
        organizationUpdated,
      )
      form.reset({
        name: organizationUpdated.name,
        slug: organizationUpdated.slug,
        // turystack:if workspaces
        workspace_mode: organizationUpdated.workspace_mode,
        // turystack:end
      })
      toast.success(t('saved'))
      onSaved()
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
        toast.error(t('notSaved'), {
          description: errorText(error),
        })

        return
      }

      const apiException = apiExceptionOf(error)
      const field =
        (apiException ? FIELD_OF[apiException.code] : undefined) ?? 'root'

      form.setError(field, {
        message: errorText(error),
        type: 'server',
      })
    }
  }

  function refusal(
    field: keyof OrganizationValues,
    fallback: string,
  ): string | undefined {
    const error = errors[field]

    if (!error) {
      return undefined
    }

    return error.type === 'server' ? error.message : fallback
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
          error={refusal('name', t('nameRequired'))}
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
        <Form.Field
          description={errors.slug ? undefined : t('slugHint')}
          error={refusal('slug', t('slugInvalid'))}
          label={t('slug')}
          tooltip={t('slugTooltip')}
        >
          <Controller
            control={form.control}
            name="slug"
            render={({ field }) => (
              <Input
                autoComplete="off"
                name={field.name}
                onBlur={field.onBlur}
                onChange={field.onChange}
                placeholder={t('slugPlaceholder')}
                value={field.value}
              />
            )}
          />
        </Form.Field>
        {/* turystack:if workspaces */}
        <Form.Field
          description={
            errors.workspace_mode ? undefined : t('workspaceModeHint')
          }
          error={refusal('workspace_mode', t('workspaceModeHint'))}
          label={t('modeLabel')}
          tooltip={t('workspaceModeTooltip')}
        >
          <Controller
            control={form.control}
            name="workspace_mode"
            render={({ field }) => (
              <SegmentedControl
                ariaLabel={t('modeLabel')}
                onChange={field.onChange}
                optionLabel={(mode) => t(`modes.${mode}`)}
                options={MODES}
                optionValue={(mode) => mode}
                value={field.value}
              />
            )}
          />
        </Form.Field>
        {/* turystack:end */}
        <Flex gap="sm" justify="end">
          <Button onClick={onCancel} variant="ghost">
            {t('cancel')}
          </Button>
          <Button
            disabledReason={update.reason}
            loading={update.loading || form.formState.isSubmitting}
            type="submit"
          >
            {t('save')}
          </Button>
        </Flex>
      </Form>
    </Flex>
  )
}
