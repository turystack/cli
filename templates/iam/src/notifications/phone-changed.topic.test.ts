// turystack:file-if email_proof && phone_proof
import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'
import { describe, expect, it } from 'vitest'

import { phoneChangedTopic } from '@/notifications/phone-changed.topic.js'

function notificationsOf() {
  return createNotificationsTestingModule({
    topics: [
      phoneChangedTopic,
    ],
  })
}

const send = {
  identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  payload: {
    phone: '•••• 7665',
  },
  recipient_contacts: [
    {
      email: 'ana@acme.test',
      locale: 'pt-br',
    },
  ],
}

describe('phoneChangedTopic', () => {
  it('names the masked number to the contact', async () => {
    const notifications = notificationsOf()

    notifications.service.send(phoneChangedTopic, send)
    await notifications.flush()

    expect(notifications.emails).toEqual([
      expect.objectContaining({
        template: 'iam.phone_changed',
        to: [
          'ana@acme.test',
        ],
      }),
    ])
    expect(notifications.emails[0]?.html).toContain('•••• 7665')
    expect(notifications.stores.inbox.records).toEqual([])
  })

  it('sends a redelivered notification once', async () => {
    const notifications = notificationsOf()

    notifications.service.send(phoneChangedTopic, send)
    await notifications.flush()
    notifications.service.send(phoneChangedTopic, send)
    await notifications.flush()

    expect(notifications.emails).toHaveLength(1)
  })

  it('refuses a payload it cannot render before anything is queued', () => {
    const notifications = notificationsOf()

    expect(() =>
      notifications.service.send(phoneChangedTopic, {
        ...send,
        payload: {
          ...send.payload,
          phone: '',
        },
      }),
    ).toThrow()
    expect(notifications.queued).toEqual([])
  })
})
