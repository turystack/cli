// turystack:file-if notice_preference
import { describe, expect, it } from 'vitest'

import { planNotificationRoutes } from '@turystack/nestjs-notifications/contract'

import { notificationAudiences } from '@/notifications/notification.audiences.js'

const plans = planNotificationRoutes(notificationAudiences)

describe('notificationAudiences', () => {
  it.each(plans)('serves $audience the notices and the switches of the person, each route by its own key', (plan) => {
    expect(plan.permissions).toEqual({
// turystack:if notice_in_app
      countNotifications: `${plan.audience}:notification.read`,
// turystack:end
      listNotificationPreferences: `${plan.audience}:notification_preference.read`,
// turystack:if notice_in_app
      listNotifications: `${plan.audience}:notification.read`,
      markAllNotificationsRead: `${plan.audience}:notification.mark_all_read`,
      markNotificationRead: `${plan.audience}:notification.mark_read`,
      markNotificationUnread: `${plan.audience}:notification.mark_unread`,
// turystack:end
      updateNotificationPreferences: `${plan.audience}:notification_preference.update`,
    })
// turystack:if company
    expect(plan.organization).toBeNull()
// turystack:end
  })

  it('knows every topic its applications translate', () => {
    for (const plan of plans) {
      expect([
        ...(plan.topicCategories?.keys() ?? []),
      ]).toContain('iam.new_sign_in')
    }
  })
})
