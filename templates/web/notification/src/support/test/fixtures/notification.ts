// turystack:file-if notice_preference
// turystack:if notice_in_app
import type { Notification } from '@/~sdk/types/notification'
// turystack:end
import type { NotificationPreferences } from '@/~sdk/types/notification-preferences'

// turystack:if notice_in_app
/** A page of the person's notices, as the API answers one. */
export function notificationPageOf(data: Notification[], totalPages = 1) {
  return {
    data,
    meta: {
      limit: 10,
      page: 1,
      total_items: data.length * totalPages,
      total_pages: data.length === 0 ? 0 : totalPages,
    },
  }
}

export function makeNotification(
  overrides: Partial<Notification> = {},
): Notification {
  return {
    actor_user_id: null,
    audience: null,
    category: 'security',
    created_at: '2026-09-07T09:41:33.000Z',
    dismissed_at: null,
    notification_id: 'ntf_00UTbTz3Q02vbMIZo4Vbukdc',
    organization_id: null,
    payload: {
      client: '__AUDIENCE__',
      device: 'Chrome on macOS',
      session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
    },
    read_at: null,
    topic: 'iam.new_sign_in',
    workspace_id: null,
    ...overrides,
  }
}

// turystack:end
export function makeNotificationPreferences(): NotificationPreferences {
  return {
    always: [],
    preferences: [
// turystack:if notice_in_app
      {
        category: 'security',
        channel: 'in_app',
        enabled: true,
      },
// turystack:end
// turystack:if notice_email
      {
        category: 'security',
        channel: 'email',
        enabled: true,
      },
// turystack:end
// turystack:if notice_whatsapp
      {
        category: 'security',
        channel: 'whatsapp',
        enabled: true,
      },
// turystack:end
    ],
  }
}
