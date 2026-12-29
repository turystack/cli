// turystack:file-if company_invite_only
import { zodResolver } from '@hookform/resolvers/zod'
// turystack:if invite_send_choice
import { useEffect, useState } from 'react'
// turystack:else
import { useEffect } from 'react'
// turystack:end
import { Controller, useForm } from 'react-hook-form'
import { useTranslations } from 'use-intl'
// turystack:if invite_to_email && invite_to_phone
import { z } from 'zod'
// turystack:else
import type { z } from 'zod'
// turystack:end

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
// turystack:if invite_send_choice
  SegmentedControl,
// turystack:end
  toast,
} from '@turystack/react-ui'

// turystack:if invite_to_phone
import { PhoneNumberInput, reportError } from '__SCOPE__/web-ui'
// turystack:else
import { reportError } from '__SCOPE__/web-ui'
// turystack:end
import { createOrganization } from '@/~sdk/organization/create-organization'
import { createOrganizationSchema } from '@/~sdk/organization/create-organization.schema'
import { inviteFirstOwner } from '@/~sdk/organization/invite-first-owner'
// turystack:if invite_send_choice
import type {
  ContactKind,
  OrganizationOwnerFormProps,
  OwnerInvitation,
} from '@/features/platform/components/organization-owner-form/organization-owner-form.types'
// turystack:else
import type {
  OrganizationOwnerFormProps,
  OwnerInvitation,
} from '@/features/platform/components/organization-owner-form/organization-owner-form.types'
// turystack:end

// turystack:if invite_to_email && invite_to_phone
const organizationOwnerValues = createOrganizationSchema
  .extend({
    email: createOrganizationSchema.shape.email.unwrap().or(z.literal('')),
    phone: createOrganizationSchema.shape.phone.unwrap().or(z.literal('')),
  })
  .refine((values) => values.email !== '' || values.phone !== '', {
    path: [
      'email',
    ],
  })
// turystack:else
const organizationOwnerValues = createOrganizationSchema
// turystack:end

type OrganizationOwnerValues = z.infer<typeof organizationOwnerValues>

/** The field a refusal is about; one about neither goes above the form. */
function refusedFieldOf(
  code: string | undefined,
// turystack:if invite_to_email && invite_to_phone
  values: OrganizationOwnerValues,
// turystack:end
// turystack:if invite_to_email && invite_to_phone
): 'email' | 'name' | 'phone' | 'root' {
// turystack:else
): '__INVITED_CONTACT__' | 'name' | 'root' {
// turystack:end
  if (code === 'iam.slug_taken') {
    return 'name'
  }

  if (code !== 'iam.invitation_pending') {
    return 'root'
  }

// turystack:if invite_to_email && invite_to_phone
  if (values.email !== '' && values.phone !== '') {
    return 'root'
  }

  return values.email === '' ? 'phone' : 'email'
// turystack:else
  return '__INVITED_CONTACT__'
// turystack:end
}

async function inviteOwner(
  { name, ...contact }: OrganizationOwnerValues,
  organization: OrganizationOwnerFormProps['organization'],
): Promise<OwnerInvitation> {
// turystack:if invite_to_email && invite_to_phone
  const owner = {
    email: contact.email || undefined,
    phone: contact.phone || undefined,
  }

// turystack:end
  if (organization) {
    return inviteFirstOwner.fetch({
// turystack:if invite_to_email && invite_to_phone
      body: owner,
// turystack:else
      body: contact,
// turystack:end
      organization_id: organization.organization_id,
    })
  }

  const organizationCreated = await createOrganization.fetch({
    body: {
// turystack:if invite_to_email && invite_to_phone
      ...owner,
// turystack:else
      ...contact,
// turystack:end
      name,
    },
  })

  return organizationCreated.invitation
}

export function OrganizationOwnerForm({
  onCancel,
  onDirtyChange,
  onInvited,
  organization,
}: OrganizationOwnerFormProps) {
  const t = useTranslations('iam.organizations')
  const tInvitation = useTranslations('iam.invitations')
  const errorText = useErrorText()
// turystack:if invite_send_choice
  const [channel, setChannel] = useState<ContactKind>('email')
// turystack:end
  const form = useForm<OrganizationOwnerValues>({
    defaultValues: {
// turystack:if invite_to_email
      email: '',
// turystack:end
      name: organization?.name ?? '',
// turystack:if invite_to_phone
      phone: '',
// turystack:end
    },
    resolver: zodResolver(organizationOwnerValues),
  })
  const { errors, isDirty } = form.formState

  // The container guards its close on it: leaving with changes asks first.
  useEffect(() => {
    onDirtyChange(isDirty)
  }, [
    isDirty,
    onDirtyChange,
  ])

  async function onSubmit(values: OrganizationOwnerValues) {
    try {
      onInvited(await inviteOwner(values, organization))
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
        toast.error(
          organization ? tInvitation('notInvited') : t('notCreated'),
          {
            description: errorText(error),
          },
        )

        return
      }

// turystack:if invite_to_email && invite_to_phone
      form.setError(refusedFieldOf(apiExceptionOf(error)?.code, values), {
// turystack:else
      form.setError(refusedFieldOf(apiExceptionOf(error)?.code), {
// turystack:end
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
  function nameError(): string | undefined {
    const error = errors.name

    if (!error) {
      return undefined
    }

    return error.type === 'server' ? error.message : t('nameRequired')
  }

// turystack:if invite_to_email
  function emailError(): string | undefined {
    const error = errors.email

    if (!error) {
      return undefined
    }

// turystack:if invite_to_email && invite_to_phone
    if (error.type === 'custom') {
      return tInvitation('contactRequired')
    }

// turystack:end
    return error.type === 'server' ? error.message : tInvitation('emailInvalid')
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
      return tInvitation('contactRequired')
    }

// turystack:end
    return error.type === 'server' ? error.message : tInvitation('phoneInvalid')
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
        {organization ? null : (
          <Form.Field error={nameError()} label={t('name')}>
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
        )}
{/* turystack:if invite_send_choice */}
        <Form.Field label={tInvitation('channel')}>
          <SegmentedControl
            block
            onChange={handleChannel}
            optionLabel="label"
            options={[
              {
                label: tInvitation('byEmail'),
                value: 'email' as const,
              },
              {
                label: tInvitation('byWhatsApp'),
                value: 'phone' as const,
              },
            ]}
            optionValue="value"
            value={channel}
          />
        </Form.Field>
        {channel === 'email' ? (
          <Form.Field
            description={tInvitation('contactHint')}
            error={emailError()}
            label={tInvitation('email')}
            tooltip={tInvitation('contactTooltip')}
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
                  placeholder={tInvitation('emailPlaceholder')}
                  value={field.value}
                />
              )}
            />
          </Form.Field>
        ) : (
          <Form.Field
            description={tInvitation('contactHint')}
            error={phoneError()}
            label={tInvitation('phone')}
            tooltip={tInvitation('contactTooltip')}
          >
            <Controller
              control={form.control}
              name="phone"
              render={({ field }) => (
                <PhoneNumberInput
                  name={field.name}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  placeholder={tInvitation('phonePlaceholder')}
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
          description={tInvitation('contactHint')}
// turystack:end
          error={emailError()}
          label={tInvitation('email')}
          tooltip={tInvitation('contactTooltip')}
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
                placeholder={tInvitation('emailPlaceholder')}
                value={field.value}
              />
            )}
          />
        </Form.Field>
{/* turystack:end */}
{/* turystack:if invite_to_phone && !invite_send_choice */}
        <Form.Field
          description={tInvitation('contactHint')}
          error={phoneError()}
          label={tInvitation('phone')}
          tooltip={tInvitation('contactTooltip')}
        >
          <Controller
            control={form.control}
            name="phone"
            render={({ field }) => (
              <PhoneNumberInput
                name={field.name}
                onBlur={field.onBlur}
                onChange={field.onChange}
                placeholder={tInvitation('phonePlaceholder')}
                value={field.value}
              />
            )}
          />
        </Form.Field>
{/* turystack:end */}
        <Flex gap="sm" justify="end" wrap="wrap">
          <Button onClick={onCancel} variant="ghost">
            {tInvitation('cancel')}
          </Button>
          <Button loading={form.formState.isSubmitting} type="submit">
            {organization ? tInvitation('send') : t('create')}
          </Button>
        </Flex>
      </Form>
    </Flex>
  )
}
