// turystack:file-if notice_preference
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { Loaded, Unavailable } from '@turystack/react-ui'

import {
  ApplicationReadFailure,
  NotificationPreferencesCard,
  permittedOutcomeOf,
  usePermissionReason,
} from '__SCOPE__/web-ui'

import {
  listNotificationPreferences,
  useListNotificationPreferences,
} from '@/~sdk/notification-preference/list-notification-preferences'
import { useUpdateNotificationPreferences } from '@/~sdk/notification-preference/update-notification-preferences'
import type { NotificationPreference } from '@/~sdk/types/notification-preference'
import type { NotificationPreferences as Preferences } from '@/~sdk/types/notification-preferences'

// The answer always holds a switch for each channel: empty is never an outcome of it.
function never() {
  return false
}

export function NotificationPreferences() {
  const t = useTranslations('iam.account.notifications')
  const queryClient = useQueryClient()
  const read = usePermissionReason([
    '__AUDIENCE__:notification_preference.read',
  ])
  const update = usePermissionReason([
    '__AUDIENCE__:notification_preference.update',
  ])
  const outcome = permittedOutcomeOf(
    read,
    useDataOutcome<Preferences>({
      empty: never,
      query: useListNotificationPreferences(undefined, {
        enabled: read.enabled,
      }),
    }),
  )
  const { mutateAsync } = useUpdateNotificationPreferences({
    onSuccess: (preferences) => {
      queryClient.setQueryData(listNotificationPreferences.key(), preferences)
    },
    // One after another: each answer holds every switch, and the last one stays.
    scope: {
      id: 'notification-preferences',
    },
  })

  function handleChangePreference(preference: NotificationPreference) {
    return mutateAsync({
      body: {
        preferences: [
          preference,
        ],
      },
    })
  }

  return (
    <Loaded
      deniedSection={
        outcome.status === 'denied' ? (
          <Unavailable
            reason={outcome.reason}
            title={t('label')}
          />
        ) : undefined
      }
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
      {({ preferences }) => (
        <NotificationPreferencesCard
          disabledReason={update.reason}
          onChangePreference={handleChangePreference}
          preferences={preferences}
        />
      )}
    </Loaded>
  )
}
