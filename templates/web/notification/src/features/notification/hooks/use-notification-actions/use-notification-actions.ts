// turystack:file-if notice_in_app
import { useTranslations } from 'use-intl'

import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import { type NotificationItem, toast } from '@turystack/react-ui'

import { reportError } from '__SCOPE__/web-ui'

import { useMarkAllNotificationsRead } from '@/~sdk/notification/mark-all-notifications-read'
import { useMarkNotificationRead } from '@/~sdk/notification/mark-notification-read'
import { useMarkNotificationUnread } from '@/~sdk/notification/mark-notification-unread'

export function useNotificationActions() {
  const t = useTranslations('notification')
  const errorText = useErrorText()

  function handleError(error: unknown) {
    const unexpected = isUnexpected(error)

    if (unexpected) {
      reportError(error)
    }

    toast.error(t('notDone'), {
      description: errorText(error),
    })
  }

  const allRead = useMarkAllNotificationsRead({
    onError: handleError,
  })
  const read = useMarkNotificationRead({
    onError: handleError,
  })
  const unread = useMarkNotificationUnread({
    onError: handleError,
  })

  return {
    markAllRead: () => allRead.mutate(),
    // Opening one already read asks for nothing.
    markRead: (item: NotificationItem) => {
      if (!item.read) {
        read.mutate({
          notification_id: item.id,
        })
      }
    },
    markUnread: (item: NotificationItem) =>
      unread.mutate({
        notification_id: item.id,
      }),
  }
}
