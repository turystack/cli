import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
// turystack:if invite_send_choice
import { useEffect, useState } from 'react'
// turystack:else
import { useEffect } from 'react'
// turystack:end
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'
// turystack:if invite_workspace_choice || invite_to_email && invite_to_phone
import { z } from 'zod'
// turystack:else
import type { z } from 'zod'
// turystack:end

import { useDataOutcome } from '@turystack/react-hooks'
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
// turystack:if invite_to_email
  Input,
// turystack:end
// turystack:if invite_send_choice
  SegmentedControl,
// turystack:end
  Select,
  toast,
} from '@turystack/react-ui'

// turystack:if invite_workspace_choice
import {
  everyRoleQueryOptions,
  everyWorkspaceQueryOptions,
} from '@/support/every-row/every-row'
// turystack:else
import { everyRoleQueryOptions } from '@/support/every-row/every-row'
// turystack:end

import {
  ApplicationReadFailure,
  permittedOutcomeOf,
// turystack:if invite_to_phone
  PhoneNumberInput,
// turystack:end
  reportError,
  usePermissionReason,
  // turystack:if !localized_content
  useRoleText,
  // turystack:end
} from '__SCOPE__/web-ui'
// turystack:if invite_workspace_choice || invite_to_email && invite_to_phone
import {
  type InviteMemberBody,
  inviteMember,
} from '@/~sdk/invitation/invite-member'
// turystack:else
import { inviteMember } from '@/~sdk/invitation/invite-member'
// turystack:end
import { inviteMemberSchema } from '@/~sdk/invitation/invite-member.schema'
// turystack:if invite_send_choice
import type {
  ContactKind,
  InvitationFormProps,
} from '@/features/members/components/invitation-form/invitation-form.types'
// turystack:else
import type { InvitationFormProps } from '@/features/members/components/invitation-form/invitation-form.types'
// turystack:end
// turystack:if invite_workspace_choice
import { WHOLE_ORGANIZATION } from '@/features/members/support/members/members.constants'
// turystack:end

// turystack:if invite_workspace_choice || invite_to_email && invite_to_phone
const inviteValues = inviteMemberSchema
  .extend({
// turystack:if invite_to_email && invite_to_phone
    email: inviteMemberSchema.shape.email.unwrap().or(z.literal('')),
    phone: inviteMemberSchema.shape.phone.unwrap().or(z.literal('')),
// turystack:end
// turystack:if invite_workspace_choice
    workspace_id: inviteMemberSchema.shape.workspace_id.or(z.literal(WHOLE_ORGANIZATION)),
// turystack:end
  })
// turystack:if invite_to_email && invite_to_phone
  .refine((values) => values.email !== '' || values.phone !== '', {
    path: [
      'email',
    ],
  })
// turystack:end

type InviteValues = z.infer<typeof inviteValues>
// turystack:else
type InviteValues = z.infer<typeof inviteMemberSchema>
// turystack:end

const ABOUT_THE_CONTACT = new Set([
  'iam.already_member',
  'iam.invitation_pending',
])

// turystack:if invite_workspace_choice || invite_to_email && invite_to_phone
export function invitationOf(values: InviteValues): InviteMemberBody {
  return {
// turystack:if invite_to_email && invite_to_phone
    email: values.email || undefined,
    phone: values.phone || undefined,
// turystack:else
    __INVITED_CONTACT__: values.__INVITED_CONTACT__,
// turystack:end
    role_id: values.role_id,
// turystack:if invite_workspace_choice
    workspace_id:
      values.workspace_id === WHOLE_ORGANIZATION
        ? null
        : (values.workspace_id ?? null),
// turystack:end
  }
}

// turystack:end
// turystack:if invite_to_email && invite_to_phone
/** With both contacts typed the refusal may be about either: it goes above the form. */
function refusedFieldOf({ email, phone }: InviteValues): 'email' | 'phone' | 'root' {
  if (email !== '' && phone !== '') {
    return 'root'
  }

  return email === '' ? 'phone' : 'email'
}

// turystack:end
export function InvitationForm({
  onCancel,
  onDirtyChange,
  onInvited,
}: InvitationFormProps) {
  const t = useTranslations('iam.invitations')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end
  const errorText = useErrorText()
// turystack:if invite_send_choice
  const [channel, setChannel] = useState<ContactKind>('email')
// turystack:end
  const rolesRead = usePermissionReason([
    'console:role.read',
  ])
  const roles = permittedOutcomeOf(
    rolesRead,
    useDataOutcome({
      query: useQuery({
        ...everyRoleQueryOptions(),
        enabled: rolesRead.enabled,
      }),
    }),
  )
  // turystack:if invite_workspace_choice
  const workspacesRead = usePermissionReason([
    'console:workspace.read',
  ])
  const workspaces = permittedOutcomeOf(
    workspacesRead,
    useDataOutcome({
      query: useQuery({
        ...everyWorkspaceQueryOptions(),
        enabled: workspacesRead.enabled,
      }),
      select: (every) => [
        {
          name: t('wholeOrganization'),
          workspace_id: WHOLE_ORGANIZATION,
        },
        ...every,
      ],
    }),
  )
  // turystack:end
  const form = useForm<InviteValues>({
    defaultValues: {
// turystack:if invite_to_email
      email: '',
// turystack:end
// turystack:if invite_to_phone
      phone: '',
// turystack:end
      role_id: '',
      // turystack:if invite_workspace_choice
      workspace_id: WHOLE_ORGANIZATION,
      // turystack:end
    },
    // turystack:if invite_workspace_choice || invite_to_email && invite_to_phone
    resolver: zodResolver(inviteValues),
    // turystack:else
    resolver: zodResolver(inviteMemberSchema),
    // turystack:end
  })
  const { errors, isDirty } = form.formState

  // The container guards its close on it: leaving with changes asks first.
  useEffect(() => {
    onDirtyChange?.(isDirty)
  }, [
    isDirty,
    onDirtyChange,
  ])

  async function onSubmit(values: InviteValues) {
    try {
      const invitation = await inviteMember.fetch({
        // turystack:if invite_workspace_choice || invite_to_email && invite_to_phone
        body: invitationOf(values),
        // turystack:else
        body: values,
        // turystack:end
      })

      onInvited?.(invitation)
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
        toast.error(t('notInvited'), {
          description: errorText(error),
        })

        return
      }

      const code = apiExceptionOf(error)?.code ?? ''
      const aboutTheContact = ABOUT_THE_CONTACT.has(code)

      form.setError(
        // turystack:if invite_to_email && invite_to_phone
        aboutTheContact ? refusedFieldOf(values) : 'root'
        // turystack:else
        aboutTheContact ? '__INVITED_CONTACT__' : 'root'
        // turystack:end
      , {
        message: errorText(error),
        type: 'server',
      })
    }
  }

// turystack:if invite_send_choice
  function handleChannel(next: ContactKind) {
    setChannel(next)
    form.setValue('email', '')
    form.setValue('phone', '')
    form.clearErrors()
  }

// turystack:end
// turystack:if invite_to_email
  function emailError(): string | undefined {
    const error = errors.email

    if (!error) {
      return undefined
    }

// turystack:if invite_to_email && invite_to_phone
    if (error.type === 'custom') {
      return t('contactRequired')
    }

// turystack:end
    return error.type === 'server' ? error.message : t('emailInvalid')
  }

// turystack:end
// turystack:if invite_to_phone
  function phoneError(): string | undefined {
// turystack:if invite_send_choice
    const error = errors.phone ?? errors.email
// turystack:else
    const error = errors.phone
// turystack:end

    if (!error) {
      return undefined
    }

// turystack:if invite_send_choice
    if (error.type === 'custom') {
      return t('contactRequired')
    }

// turystack:end
    return error.type === 'server' ? error.message : t('phoneInvalid')
  }

// turystack:end
  return (
    <Flex direction="column" gap="md">
      {errors.root ? (
        <Alert variant="destructive">
          <Alert.Description>{errors.root.message}</Alert.Description>
        </Alert>
      ) : null}
      <Form onSubmit={form.handleSubmit(onSubmit)}>
{/* turystack:if invite_send_choice */}
        <Form.Field label={t('channel')}>
          <SegmentedControl
            block
            onChange={handleChannel}
            optionLabel="label"
            options={[
              {
                label: t('byEmail'),
                value: 'email' as const,
              },
              {
                label: t('byWhatsApp'),
                value: 'phone' as const,
              },
            ]}
            optionValue="value"
            value={channel}
          />
        </Form.Field>
        {channel === 'email' ? (
          <Form.Field
            description={t('contactHint')}
            error={emailError()}
            label={t('email')}
            tooltip={t('contactTooltip')}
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
        ) : (
          <Form.Field
            description={t('contactHint')}
            error={phoneError()}
            label={t('phone')}
            tooltip={t('contactTooltip')}
          >
            <Controller
              control={form.control}
              name="phone"
              render={({ field }) => (
                <PhoneNumberInput
                  name={field.name}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  placeholder={t('phonePlaceholder')}
                  value={field.value}
                />
              )}
            />
          </Form.Field>
        )}
{/* turystack:end */}
{/* turystack:if invite_to_email && !invite_send_choice */}
        <Form.Field
        // turystack:if !invite_to_phone
          description={t('contactHint')}
        // turystack:end
          error={emailError()}
          label={t('email')}
          tooltip={t('contactTooltip')}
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
{/* turystack:if invite_to_phone && !invite_send_choice */}
        <Form.Field
          description={t('contactHint')}
          error={phoneError()}
          label={t('phone')}
          tooltip={t('contactTooltip')}
        >
          <Controller
            control={form.control}
            name="phone"
            render={({ field }) => (
              <PhoneNumberInput
                name={field.name}
                onBlur={field.onBlur}
                onChange={field.onChange}
                placeholder={t('phonePlaceholder')}
                value={field.value}
              />
            )}
          />
        </Form.Field>
{/* turystack:end */}
        <Form.Field
          error={errors.role_id ? t('roleRequired') : undefined}
          label={t('role')}
          tooltip={t('roleTooltip')}
        >
          <Controller
            control={form.control}
            name="role_id"
            render={({ field }) => (
              <Select
                clearable={false}
                errorSection={
                  roles.status === 'error' ? (
                    <ApplicationReadFailure
                      error={roles.error}
                      onRetry={roles.retry}
                    />
                  ) : undefined
                }
                mode="single"
                onChange={field.onChange}
                // turystack:if localized_content
                optionLabel={(role) => role.name}
                // turystack:else
                optionLabel={nameOf}
                // turystack:end
                optionValue="role_id"
                outcome={roles}
                placeholder={t('rolePlaceholder')}
                value={field.value === '' ? null : field.value}
              />
            )}
          />
        </Form.Field>
        {/* turystack:if invite_workspace_choice */}
        <Form.Field
          description={t('workspaceHint')}
          label={t('workspace')}
          tooltip={t('workspaceTooltip')}
        >
          <Controller
            control={form.control}
            name="workspace_id"
            render={({ field }) => (
              <Select
                clearable={false}
                errorSection={
                  workspaces.status === 'error' ? (
                    <ApplicationReadFailure
                      error={workspaces.error}
                      onRetry={workspaces.retry}
                    />
                  ) : undefined
                }
                mode="single"
                onChange={field.onChange}
                optionLabel="name"
                optionValue="workspace_id"
                outcome={workspaces}
                placeholder={t('workspacePlaceholder')}
                value={field.value ?? WHOLE_ORGANIZATION}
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
            {t('send')}
          </Button>
        </Flex>
      </Form>
    </Flex>
  )
}
