// turystack:file-if notice_preference
import type { NotificationRoutesOptions } from '@turystack/nestjs-notifications/contract'

import { iamTopics, PERMISSION, type PermissionKey } from '__SCOPE__/iam'

// The person's own notices and switches, the same in every app.
export const notificationAudiences = {
  audiences: {
// turystack:if app_backoffice
    backoffice: {
      permissions: {
// turystack:if notice_in_app
        countNotifications: PERMISSION.backoffice.notification.read,
        listNotifications: PERMISSION.backoffice.notification.read,
        markAllNotificationsRead: PERMISSION.backoffice.notification.mark_all_read,
        markNotificationRead: PERMISSION.backoffice.notification.mark_read,
        markNotificationUnread: PERMISSION.backoffice.notification.mark_unread,
// turystack:end
        listNotificationPreferences: PERMISSION.backoffice.notification_preference.read,
        updateNotificationPreferences:
          PERMISSION.backoffice.notification_preference.update,
      },
    },
// turystack:end
// turystack:if company
    console: {
      permissions: {
// turystack:if notice_in_app
        countNotifications: PERMISSION.console.notification.read,
        listNotifications: PERMISSION.console.notification.read,
        markAllNotificationsRead: PERMISSION.console.notification.mark_all_read,
        markNotificationRead: PERMISSION.console.notification.mark_read,
        markNotificationUnread: PERMISSION.console.notification.mark_unread,
// turystack:end
        listNotificationPreferences: PERMISSION.console.notification_preference.read,
        updateNotificationPreferences:
          PERMISSION.console.notification_preference.update,
      },
    },
// turystack:else
    customer: {
      permissions: {
// turystack:if notice_in_app
        countNotifications: PERMISSION.customer.notification.read,
        listNotifications: PERMISSION.customer.notification.read,
        markAllNotificationsRead: PERMISSION.customer.notification.mark_all_read,
        markNotificationRead: PERMISSION.customer.notification.mark_read,
        markNotificationUnread: PERMISSION.customer.notification.mark_unread,
// turystack:end
        listNotificationPreferences: PERMISSION.customer.notification_preference.read,
        updateNotificationPreferences:
          PERMISSION.customer.notification_preference.update,
      },
    },
// turystack:end
  },
  topics: iamTopics,
} as const satisfies NotificationRoutesOptions<PermissionKey>
