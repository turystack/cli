// turystack:file-if company
import { useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import { useInfiniteDataOutcome } from '@turystack/react-hooks'
import {
  apiExceptionOf,
  useDataOutcomeConfig,
  useErrorText,
} from '@turystack/react-i18n'
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Flex,
  List,
  Typography,
  Unavailable,
} from '@turystack/react-ui'

import {
  ApplicationReadFailure,
  IAM_DENIAL_CODES,
  initialsOf,
  // turystack:if !localized_content
  useRoleText,
  // turystack:end
} from '__SCOPE__/web-ui'
import { useChooseOrganization } from '@/~sdk/organization/choose-organization'
import { listOrganizations } from '@/~sdk/organization/list-organizations'
import type {
  OrganizationChoice,
  OrganizationChoiceListProps,
  OrganizationChoiceRowProps,
} from '@/features/organization-choice/components/organization-choice-list/organization-choice-list.types'
import {
  ORGANIZATION_CHOICE_EXPIRED_CODE,
  ORGANIZATION_CHOICE_PAGE,
} from '@/features/organization-choice/support/organization-choice/organization-choice.constants'
import { useCompleteSignIn } from '@/hooks/use-complete-sign-in/use-complete-sign-in'
import { useRefusal } from '@/hooks/use-refusal/use-refusal'
import { AuthHeading } from '@/ui/auth-heading/auth-heading'
import { RefusalAlert } from '@/ui/refusal-alert/refusal-alert'

function OrganizationChoiceRow({
  busy,
  choosing,
  onChoose,
  organization,
  reason,
}: OrganizationChoiceRowProps) {
  const t = useTranslations('iam.organizationChoice')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end

  function handleChoose() {
    onChoose(organization)
  }

  return (
    <Card size="sm">
      <Card.Content>
        <Flex align="center" gap="sm" justify="between">
          <Flex align="center" gap="sm">
            <Avatar alt="" size="sm" variant="square">
              {initialsOf(organization.name)}
            </Avatar>
            <Flex align="start" direction="column" gap="xs">
              <Typography component="span" size="sm" weight="semibold">
                {organization.name}
              </Typography>
              <Badge size="sm" variant="secondary">
                {/* turystack:if localized_content */}
                {organization.role.name}
                {/* turystack:else */}
                {nameOf(organization.role)}
                {/* turystack:end */}
              </Badge>
            </Flex>
          </Flex>
          <Button
            ariaLabel={t('openOf', {
              name: organization.name,
            })}
            disabled={busy && !choosing}
            disabledReason={reason}
            loading={choosing}
            onClick={handleChoose}
            size="sm"
            variant="outline"
          >
            {t('open')}
          </Button>
        </Flex>
      </Card.Content>
    </Card>
  )
}

export function OrganizationChoiceList({
  clientId,
  onChosen,
  onSignIn,
  transactionId,
}: OrganizationChoiceListProps) {
  const t = useTranslations('iam.organizationChoice')
  const tSignIn = useTranslations('iam.signIn')
  const tApp = useTranslations('app.actions')
  const errorText = useErrorText()
  const chooseOrganization = useChooseOrganization()
  const completeSignIn = useCompleteSignIn()
  const [choosing, setChoosing] = useState<string>()
  const refusal = useRefusal({
    clientId,
  })
  const config = useDataOutcomeConfig({
    denialCodes: IAM_DENIAL_CODES,
  })
  const query = useInfiniteQuery({
    ...listOrganizations.infinite({
      limit: ORGANIZATION_CHOICE_PAGE,
      transaction_id: transactionId,
    }),
    enabled: transactionId !== '',
  })
  const { hasMore, loadingMore, onLoadMore, outcome } = useInfiniteDataOutcome({
    denied: (error) => {
      const expired =
        apiExceptionOf(error)?.code === ORGANIZATION_CHOICE_EXPIRED_CODE

      return expired ? errorText(error) : config.denied(error)
    },
    query,
    select: (pages) => pages.flatMap((page) => page.data),
  })

  async function handleChoose(organization: OrganizationChoice) {
    setChoosing(organization.organization_id)
    refusal.clear()

    try {
      await completeSignIn(
        clientId,
        () =>
          chooseOrganization.mutateAsync({
            body: {
              organization_id: organization.organization_id,
              transaction_id: transactionId,
            },
          }),
        onChosen,
      )
    } catch (error) {
      setChoosing(undefined)
      refusal.fail(error)
    }
  }

  if (!transactionId) {
    return <Typography>{tSignIn('missingTransaction')}</Typography>
  }

  return (
    <Flex align="stretch" direction="column" gap="md">
      <AuthHeading description={t('description')} title={t('title')} />
      <Flex direction="column" gap="md">
        <RefusalAlert
          message={refusal.message}
          onSignInAgain={refusal.onSignInAgain}
        />
        <List
          ariaLabel={t('title')}
          deniedSection={
            outcome.status === 'denied' ? (
              <Unavailable
                action={
                  <Button onClick={onSignIn} variant="outline">
                    {t('signInAgain')}
                  </Button>
                }
                reason={outcome.reason}
                size="sm"
                title={t('unavailable')}
                variant="plain"
              />
            ) : undefined
          }
          emptySection={
            <EmptyState
              action={
                <Button onClick={onSignIn} variant="outline">
                  {t('signInAgain')}
                </Button>
              }
              description={t('emptyDescription')}
              size="sm"
              title={t('empty')}
            />
          }
          errorSection={
            outcome.status === 'error' ? (
              <ApplicationReadFailure
                error={outcome.error}
                onRetry={outcome.retry}
              />
            ) : undefined
          }
          gap="sm"
          infinite={{
            error: query.isFetchNextPageError,
            errorSection: (
              <Flex align="center" direction="column" gap="xs">
                <Typography size="sm" variant="muted">
                  {t('moreFailed')}
                </Typography>
                <Button onClick={onLoadMore} size="sm" variant="outline">
                  {tApp('tryAgain')}
                </Button>
              </Flex>
            ),
            hasMore,
            loadingMore,
            loadingMoreText: t('loadingMore'),
            loadMoreText: t('loadMore'),
            onLoadMore,
          }}
          itemKey="organization_id"
          outcome={outcome}
          renderItem={(organization) => (
            <OrganizationChoiceRow
              busy={choosing !== undefined}
              choosing={choosing === organization.organization_id}
              onChoose={handleChoose}
              organization={organization}
              reason={refusal.reason}
            />
          )}
        />
      </Flex>
    </Flex>
  )
}
