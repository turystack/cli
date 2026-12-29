// turystack:file-if sign_in_password && notice_email
import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'
import { describe, expect, it } from 'vitest'

import { mockUser } from '@/entities/user/index.js'
import { passwordChangedTopic } from '@/notifications/password-changed.topic.js'

const user = mockUser()

function notificationsOf() {
  return createNotificationsTestingModule({
    recipients: {
      users: [
        {
          email: 'ana@acme.test',
          locale: 'pt-br',
          phone: null,
          user_id: user.user_id,
        },
      ],
    },
    topics: [
      passwordChangedTopic,
    ],
  })
}

const send = {
  identifier: user.user_id,
  payload: {
    user_id: user.user_id,
  },
  recipient_user_ids: [
    user.user_id,
  ],
}

describe('passwordChangedTopic', () => {
  it('e-mails who holds the account, once, even when the queue repeats it', async () => {
    const notifications = notificationsOf()

    notifications.service.send(passwordChangedTopic, send)
    await notifications.flush()
    notifications.service.send(passwordChangedTopic, send)
    await notifications.flush()

    expect(notifications.emails).toEqual([
      expect.objectContaining({
        template: 'iam.password_changed',
        to: [
          'ana@acme.test',
        ],
      }),
    ])
  })

  it('refuses a payload it cannot render before anything is queued', () => {
    const notifications = notificationsOf()

    expect(() =>
      notifications.service.send(passwordChangedTopic, {
        ...send,
        payload: {} as never,
      }),
    ).toThrow()
    expect(notifications.queued).toEqual([])
  })
})
