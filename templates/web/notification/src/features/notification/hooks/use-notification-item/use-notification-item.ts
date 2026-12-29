// turystack:file-if notice_in_app
import { useTranslations } from 'use-intl'

import type { NotificationItem } from '@turystack/react-ui'

import type { Notification } from '@/~sdk/types/notification'

function textOf(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

// A notice in the reader's language; a topic the catalogue does not word is shown by its id.
export function useNotificationItem() {
  const t = useTranslations('notification.topics')

  return function itemOf(notification: Notification): NotificationItem {
    const title = `${notification.topic}.title` as Parameters<typeof t>[0]
    const known = t.has(title)

    return {
      at: new Date(notification.created_at),
      description: textOf(notification.payload.device),
      id: notification.notification_id,
      read: notification.read_at !== null,
      title: known ? t(title) : notification.topic,
    }
  }
}
