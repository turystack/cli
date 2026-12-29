// turystack:file-if notice_in_app
import { describe, expect, it } from 'vitest'

import { renderHookWithProviders } from '@turystack/react-testing'

import type { Notification } from '@/~sdk/types/notification'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { makeNotification } from '@/support/test/fixtures/notification'

import { useNotificationItem } from './use-notification-item'

function itemOf(notification: Notification) {
  return renderHookWithProviders(() => useNotificationItem()).result.current(
    notification,
  )
}

describe('useNotificationItem', () => {
  it('says what happened, where and when, and that nobody read it', () => {
    const notification = makeNotification()

    expect(itemOf(notification)).toEqual({
      at: new Date(notification.created_at),
      description: 'Chrome on macOS',
      id: notification.notification_id,
      read: false,
      title: messages.notification.topics.iam.new_sign_in.title,
    })
  })

  it('leaves out the device nobody knows, and keeps the notice read', () => {
    const item = itemOf(
      makeNotification({
        payload: {
          device: null,
        },
        read_at: '2026-09-07T10:00:00.000Z',
      }),
    )

    expect(item.description).toBeUndefined()
    expect(item.read).toBe(true)
  })

  it('shows a topic without words by its id', () => {
    expect(
      itemOf(
        makeNotification({
          topic: 'iam.code',
        }),
      ).title,
    ).toBe('iam.code')
  })
})
