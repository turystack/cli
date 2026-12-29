import { useTranslations } from 'use-intl'

import { type DataQuery, useDataOutcome } from '@turystack/react-hooks'
import { CircleCheckIcon, TriangleAlertIcon } from '@turystack/react-icons'
import {
  Badge,
  Card,
  DateText,
  DescriptionList,
  Flex,
  Loaded,
  Typography,
} from '@turystack/react-ui'

import type {
  UserOverviewCardProps,
  UserOverviewProps,
  VerificationBadgeProps,
} from './user-overview-card.types'
import {
  ApplicationReadFailure,
  applicationLocaleNames,
} from '__SCOPE__/web-ui'
import { useGetUser } from '@/~sdk/user/get-user'

// The language in its own words, as the person picked it; a code no app ships reads as is.
function languageOf(locale: string): string {
  const names: Record<string, string> = applicationLocaleNames

  return names[locale] ?? locale
}

function VerificationBadge({ verified }: VerificationBadgeProps) {
  const t = useTranslations('iam.people')

  // A verified contact is the rest state: only the exception gets a badge.
  if (verified) {
    return null
  }

  return (
    <Badge size="sm" variant="warning">
      {t('unverified')}
    </Badge>
  )
}

function UserOverview({ user }: UserOverviewProps) {
  const t = useTranslations('iam.people')

  return (
    <Flex align="stretch" direction="column" gap="md">
      <Card>
        <Card.Content>
          <Flex align="center" gap="md">
            {user.__VERIFIED_CONTACT___verified ? (
              <CircleCheckIcon size={20} />
            ) : (
              <TriangleAlertIcon size={20} />
            )}
            <Flex align="stretch" direction="column" gap="none">
              <Typography weight="medium">
                {user.__VERIFIED_CONTACT___verified
                  ? t('verifiedTitle')
                  : t('unverifiedTitle')}
              </Typography>
              <Typography size="sm" variant="muted">
                {t('lastSignIn')}:{' '}
                {user.last_signed_in_at ? (
                  <DateText
                    inheritColor
                    size="inherit"
                    value={user.last_signed_in_at}
                    variant="timestamp"
                  />
                ) : (
                  t('never')
                )}
              </Typography>
            </Flex>
          </Flex>
        </Card.Content>
      </Card>
      <Card>
        <Card.Header>
          <Card.Title headingLevel={2}>{t('contact')}</Card.Title>
        </Card.Header>
        <Card.Content>
          <DescriptionList
            dividers
            items={[
              // turystack:if email
              // turystack:if email_required
              {
                copyable: user.email,
                key: 'email',
                label: t('email'),
                value: (
                  <Flex align="center" gap="sm" wrap="wrap">
                    {user.email}
                    <VerificationBadge verified={user.email_verified} />
                  </Flex>
                ),
              },
              // turystack:else
              {
                key: 'email',
                label: t('email'),
                value: user.email ? (
                  <Flex align="center" gap="sm" wrap="wrap">
                    {user.email}
                    <VerificationBadge verified={user.email_verified} />
                  </Flex>
                ) : null,
              },
              // turystack:end
              // turystack:end
              // turystack:if phone
              {
                key: 'phone',
                label: t('phone'),
                value: user.phone ? (
                  <Flex align="center" gap="sm" wrap="wrap">
                    {user.phone}
                    <VerificationBadge verified={user.phone_verified} />
                  </Flex>
                ) : null,
              },
              // turystack:end
            ]}
            layout="inline"
          />
        </Card.Content>
      </Card>
      <Card>
        <Card.Header>
          <Card.Title headingLevel={2}>{t('account')}</Card.Title>
        </Card.Header>
        <Card.Content>
          <DescriptionList
            dividers
            items={[
              {
                key: 'locale',
                label: t('locale'),
                value: languageOf(user.locale),
              },
              {
                key: 'created_at',
                label: t('created'),
                value: (
                  <DateText
                    inheritColor
                    size="inherit"
                    value={user.created_at}
                    variant="timestamp"
                  />
                ),
              },
            ]}
            layout="inline"
          />
        </Card.Content>
      </Card>
    </Flex>
  )
}

export function UserOverviewCard({ userId }: UserOverviewCardProps) {
  const query: DataQuery<UserOverviewProps['user']> = useGetUser({
    user_id: userId,
  })
  const outcome = useDataOutcome({
    query,
  })

  return (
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
      {(user) => <UserOverview user={user} />}
    </Loaded>
  )
}
