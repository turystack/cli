// turystack:file-if notice_preference
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { Card, Flex, Switch, toast } from '@turystack/react-ui'
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CHANNELS,
} from '@/features/notification/components/notification-preferences-card/notification-preferences-card.constants.js'
import type {
  BaseNotificationPreference,
  NotificationPreferencesCardProps,
} from '@/features/notification/components/notification-preferences-card/notification-preferences-card.types.js'
import { reportError } from '@/support/report-error/report-error.js'

/**
 * Where each subject reaches the person: one card per subject, one switch per
 * channel the product has. A switch moves at once and saves after; a save that
 * fails puts it back and says why.
 */
export function NotificationPreferencesCard<
  Preference extends BaseNotificationPreference,
>({
  disabledReason,
  onChangePreference,
  preferences,
}: NotificationPreferencesCardProps<Preference>) {
  const t = useTranslations('notification')
  const errorText = useErrorText()
  const [saving, setSaving] = useState<Preference[]>([])

  async function save(change: Preference) {
    setSaving((current) => [
      change,
      ...current,
    ])

    try {
      await onChangePreference(change)
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
      }

      toast.error(t('preferences.notSaved'), {
        description: errorText(error),
      })
    }

    setSaving((current) => current.filter((candidate) => candidate !== change))
  }

  function preferenceOf(category: string, channel: string) {
    // The last one asked is what the person sees.
    return [
      ...saving,
      ...preferences,
    ].find(
      (preference) =>
        preference.category === category && preference.channel === channel,
    )
  }

  return (
    <Flex
      align="stretch"
      direction="column"
      gap="md"
    >
      {NOTIFICATION_CATEGORIES.map((category) => (
        <Card key={category}>
          <Card.Header>
            <Card.Title>
              {t(`categories.${category}.name`)}
            </Card.Title>
            <Card.Description>
              {t(`categories.${category}.description`)}
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <Flex
              align="stretch"
              direction="column"
              gap="md"
            >
              {NOTIFICATION_CHANNELS.map((channel) => {
                const preference = preferenceOf(category, channel)

                return preference === undefined ? null : (
                  <Switch
                    checked={preference.enabled}
                    disabledReason={disabledReason}
                    key={channel}
                    label={t(`channels.${channel}`)}
                    onCheckedChange={(enabled) =>
                      void save({
                        ...preference,
                        enabled,
                      })
                    }
                  />
                )
              })}
            </Flex>
          </Card.Content>
        </Card>
      ))}
    </Flex>
  )
}
