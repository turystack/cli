import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import {
  ActionImpact,
  Avatar,
  Confirm,
  DateText,
  DescriptionList,
  Flex,
  Form,
  Identity,
  Loaded,
  Select,
  Sheet,
  toast,
} from '@turystack/react-ui'

import { everyRoleQueryOptions } from '@/support/every-row/every-row'

import {
  ApplicationReadFailure,
  initialsOf,
  permittedOutcomeOf,
  reportError,
  usePermissionReason,
  // turystack:if !localized_content
  useRoleText,
  // turystack:end
} from '__SCOPE__/web-ui'
import { changeMemberRole } from '@/~sdk/membership/change-member-role'
import { getMember, useGetMember } from '@/~sdk/membership/get-member'
import { removeMember } from '@/~sdk/membership/remove-member'
import type {
  MemberDetailsProps,
  MemberRemovalDialogProps,
  MemberRoleChangeDialogProps,
  MembershipSheetProps,
} from '@/features/members/components/membership-sheet/membership-sheet.types'
import { MembershipStatus } from '@/features/members/components/membership-status/membership-status'

export function MemberRoleChangeDialog({
  member,
  onClose,
  open,
}: MemberRoleChangeDialogProps) {
  const t = useTranslations('iam.members')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end
  const errorText = useErrorText()
  const queryClient = useQueryClient()
  const [roleId, setRoleId] = useState(member.role.role_id)
  const read = usePermissionReason([
    'console:role.read',
  ])
  const roles = permittedOutcomeOf(
    read,
    useDataOutcome({
      query: useQuery({
        ...everyRoleQueryOptions(),
        enabled: open && read.enabled,
      }),
      select: (every) => {
        const listed = every.some((role) => role.role_id === member.role.role_id)

        return listed
          ? every
          : [
              member.role,
              ...every,
            ]
      },
    }),
  )
  const unchanged = roleId === member.role.role_id

  function handleRoleChange(next: string | null) {
    if (next !== null) {
      setRoleId(next)
    }
  }

  function handleClose() {
    setRoleId(member.role.role_id)
    onClose()
  }

  async function handleConfirm() {
    try {
      const memberRoleChanged = await changeMemberRole.fetch({
        body: {
          role_id: roleId,
        },
        membership_id: member.membership_id,
      })

      queryClient.setQueryData(
        getMember.key({
          membership_id: member.membership_id,
        }),
        memberRoleChanged,
      )
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
      }

      throw new Error(errorText(error))
    }

    toast.success(t('roleChanged'))
  }

  return (
    <Confirm
      confirmProps={{
        disabledReason: unchanged ? t('pickAnotherRole') : undefined,
      }}
      confirmText={t('changeRole')}
      content={
        <Form>
          <Form.Field label={t('role')} tooltip={t('roleTooltip')}>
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
              onChange={handleRoleChange}
              // turystack:if localized_content
              optionLabel={(role) => role.name}
              // turystack:else
              optionLabel={nameOf}
              // turystack:end
              optionValue="role_id"
              outcome={roles}
              placeholder={t('rolePlaceholder')}
              value={roleId}
            />
          </Form.Field>
        </Form>
      }
      description={t('changeRoleDescription')}
      onClose={handleClose}
      onConfirm={handleConfirm}
      open={open}
      title={t('changeRoleTitle', {
        name: member.user.name,
      })}
    />
  )
}

export function MemberRemovalDialog({
  member,
  onClose,
  onRemoved,
  open,
}: MemberRemovalDialogProps) {
  const t = useTranslations('iam.members')
  const errorText = useErrorText()
  const impact = useDataOutcome({
    query: useQuery({
      ...removeMember.impact({
        membership_id: member.membership_id,
      }),
      enabled: open,
    }),
    select: (read) => ({
      ...read,
      notice:
        read.notice === null
          ? null
          : (errorText.reasonOf({
              allowed: false,
              reason: read.notice,
            }) ?? null),
    }),
  })

  function kindLabel(kind: string, count: number) {
    switch (kind) {
      case 'session':
        return t('kinds.session', {
          count,
        })
      default:
        return t('kinds.other', {
          count,
        })
    }
  }

  function blockingLabel(code: string) {
    return errorText.reasonOf({
      allowed: false,
      reason: code,
    })
  }

  async function handleConfirm() {
    try {
      await removeMember.fetch({
        membership_id: member.membership_id,
      })
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
      }

      throw new Error(errorText(error))
    }

    toast.success(
      t('removed', {
        name: member.user.name,
      }),
    )
    onRemoved()
  }

  return (
    <ActionImpact
      action="delete"
      blockingLabel={blockingLabel}
      confirmProps={{
        variant: 'destructive',
      }}
      confirmText={t('remove')}
      description={t('removeDescription')}
      impact={impact}
      kindLabel={kindLabel}
      onClose={onClose}
      onConfirm={handleConfirm}
      open={open}
      title={t('removeTitle', {
        name: member.user.name,
      })}
    />
  )
}

function MemberDetails({ member }: MemberDetailsProps) {
  const t = useTranslations('iam.members')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end

  return (
    <Flex align="stretch" direction="column" gap="lg">
      <Identity
        description={member.user.__PRIMARY_CONTACT__}
        media={
          <Avatar alt="" size="md">
            {initialsOf(member.user.name)}
          </Avatar>
        }
        title={member.user.name}
      />
      <DescriptionList
        columns={2}
        items={[
          {
            key: 'role',
            label: t('role'),
            // turystack:if localized_content
            value: member.role.name,
            // turystack:else
            value: nameOf(member.role),
            // turystack:end
          },
          {
            key: 'status',
            label: t('statusLabel'),
            value: <MembershipStatus status={member.status} />,
          },
          // turystack:if workspaces
          {
            key: 'scope',
            label: t('scope'),
            value: member.workspace?.name ?? t('wholeOrganization'),
          },
          // turystack:end
          {
            key: 'added',
            label: t('added'),
            value: (
              <DateText
                inheritColor
                size="inherit"
                value={member.created_at}
                variant="timestamp"
              />
            ),
          },
        ]}
      />
    </Flex>
  )
}

export function MembershipSheet({
  membership,
  onDismiss,
}: MembershipSheetProps) {
  const t = useTranslations('iam.members')
  const read = usePermissionReason([
    'console:member.read',
  ])
  const query = useGetMember(
    {
      membership_id: membership,
    },
    {
      enabled: read.enabled,
    },
  )
  const outcome = permittedOutcomeOf(
    read,
    useDataOutcome({
      query,
    }),
  )

  function handleOpenChange() {
    onDismiss()
  }

  return (
    <Sheet
      onChange={handleOpenChange}
      open={membership !== undefined}
      size="md"
    >
      <Sheet.Header bordered closable>
        <Sheet.Header.Title>{t('member')}</Sheet.Header.Title>
        <Sheet.Header.Description>
          {t('memberDescription')}
        </Sheet.Header.Description>
      </Sheet.Header>
      <Sheet.Body>
        <Loaded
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
          {(member) => <MemberDetails member={member} />}
        </Loaded>
      </Sheet.Body>
    </Sheet>
  )
}
