// turystack:file-if notice
import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'
// turystack:if !notice_preference
import { userRealtimeChannel } from '@turystack/nestjs-notifications/realtime'
// turystack:end
import { describe, expect, it } from 'vitest'

import { mockSession } from '@/entities/session/index.js'
import { newSignInTopic } from '@/notifications/new-sign-in.topic.js'

const session = mockSession()

function notificationsOf() {
  return createNotificationsTestingModule({
// turystack:if notice_preference
    recipients: {
      users: [
        {
          email: 'ana@acme.test',
          locale: 'en',
          phone: '+5511987654321',
          user_id: session.user_id,
        },
      ],
    },
// turystack:end
    topics: [
      newSignInTopic,
    ],
// turystack:if notice_whatsapp
    whatsAppTemplates: {
      'iam.new_sign_in': {
        languages: 'en_US,pt_BR',
        name: 'new_sign_in',
      },
    },
// turystack:end
  })
}

const send = {
// turystack:if !notice_preference
  channel: userRealtimeChannel(session.user_id),
// turystack:end
  identifier: session.session_id,
  payload: {
    client: session.client,
    device: session.device,
    session_id: session.session_id,
  },
// turystack:if notice_preference
  recipient_user_ids: [
    session.user_id,
  ],
// turystack:end
}

describe('newSignInTopic', () => {
  it('may be turned off by the person, through the channels of the project alone', () => {
    expect(newSignInTopic.mandatory).toBe(false)
    expect(Object.keys(newSignInTopic.channels).sort()).toEqual([
// turystack:if notice_email
      'email',
// turystack:end
// turystack:if notice_in_app
      'inApp',
// turystack:end
// turystack:if notice_realtime
      'realtime',
// turystack:end
// turystack:if notice_whatsapp
      'whatsapp',
// turystack:end
    ])
  })
// turystack:if notice_preference

  it('reaches the person once, even when the queue repeats it', async () => {
    const notifications = notificationsOf()

    notifications.service.send(newSignInTopic, send)
    await notifications.flush()
    notifications.service.send(newSignInTopic, send)
    await notifications.flush()

// turystack:if notice_email
    expect(notifications.emails).toHaveLength(1)
    expect(notifications.emails[0]).toMatchObject({
      template: 'iam.new_sign_in',
      to: [
        'ana@acme.test',
      ],
    })
// turystack:end
// turystack:if notice_in_app
    expect(notifications.stores.inbox.records).toHaveLength(1)
    expect(notifications.stores.inbox.records[0]).toMatchObject({
      payload: send.payload,
      topic: 'iam.new_sign_in',
      user_id: session.user_id,
    })
// turystack:end
// turystack:if notice_whatsapp
    expect(notifications.whatsApp).toHaveLength(1)
// turystack:end
  })
// turystack:else

  it('goes to who has a screen open, with nothing queued nor kept', () => {
    const notifications = notificationsOf()

    notifications.service.send(newSignInTopic, send)

    expect(notifications.queued).toEqual([])
    expect(notifications.stores.inbox.records).toEqual([])
  })
// turystack:end
})
