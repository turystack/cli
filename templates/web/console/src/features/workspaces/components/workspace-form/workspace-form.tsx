// turystack:file-if workspaces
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
import { Alert, Button, Flex, Form, Input, toast } from '@turystack/react-ui'

import { reportError } from '__SCOPE__/web-ui'
import { createWorkspace } from '@/~sdk/workspace/create-workspace'
import { createWorkspaceSchema } from '@/~sdk/workspace/create-workspace.schema'
import { updateWorkspace } from '@/~sdk/workspace/update-workspace'
import type { WorkspaceFormProps } from '@/features/workspaces/components/workspace-form/workspace-form.types'

type WorkspaceValues = z.infer<typeof createWorkspaceSchema>

export function WorkspaceForm(properties: WorkspaceFormProps) {
  const { onCancel, onDirtyChange, onSaved } = properties
  const t = useTranslations('iam.workspaces')
  const errorText = useErrorText()
  const renaming =
    properties.mode === 'rename' ? properties.workspace : undefined
  const form = useForm<WorkspaceValues>({
    defaultValues: {
      name: renaming?.name ?? '',
    },
    resolver: zodResolver(createWorkspaceSchema),
  })
  const { errors, isDirty } = form.formState

  // The container guards its close on it: leaving with changes asks first.
  useEffect(() => {
    onDirtyChange?.(isDirty)
  }, [
    isDirty,
    onDirtyChange,
  ])

  async function onSubmit(values: WorkspaceValues) {
    try {
      const workspaceSaved = renaming
        ? await updateWorkspace.fetch({
            body: values,
            workspace_id: renaming.workspace_id,
          })
        : await createWorkspace.fetch({
            body: values,
          })

      onSaved?.(workspaceSaved)
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
        toast.error(t('notSaved'), {
          description: errorText(error),
        })

        return
      }

      const code = apiExceptionOf(error)?.code ?? ''

      form.setError(code === 'iam.workspace_already_exists' ? 'name' : 'root', {
        message: errorText(error),
        type: 'server',
      })
    }
  }

  function nameError(): string | undefined {
    const error = errors.name

    if (!error) {
      return undefined
    }

    return error.type === 'server' ? error.message : t('nameRequired')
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
        <Flex gap="sm" justify="end" wrap="wrap">
          <Button onClick={onCancel} variant="ghost">
            {t('cancel')}
          </Button>
          <Button loading={form.formState.isSubmitting} type="submit">
            {renaming ? t('rename') : t('create')}
          </Button>
        </Flex>
      </Form>
    </Flex>
  )
}
