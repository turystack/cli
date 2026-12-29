// turystack:file-if email_proof
import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'
import { describe, expect, it } from 'vitest'

import { emailChangedTopic } from '@/notifications/email-changed.topic.js'

function notificationsOf() {
  return createNotificationsTestingModule({
    topics: [
      emailChangedTopic,
    ],
  })
}

const send = {
  identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  payload: {
    email: 'ana.nova@acme.test',
  },
  recipient_contacts: [
    {
      email: 'ana@acme.test',
      locale: 'pt-br',
    },
  ],
}

describe('emailChangedTopic', () => {
  it('names the new address to the contact', async () => {
    const notifications = notificationsOf()

    notifications.service.send(emailChangedTopic, send)
    await notifications.flush()

    expect(notifications.emails).toEqual([
      expect.objectContaining({
        template: 'iam.email_changed',
        to: [
          'ana@acme.test',
        ],
      }),
    ])
    expect(notifications.emails[0]?.html).toContain('ana.nova@acme.test')
    expect(notifications.stores.inbox.records).toEqual([])
  })

  it('sends a redelivered notification once', async () => {
    const notifications = notificationsOf()

    notifications.service.send(emailChangedTopic, send)
    await notifications.flush()
    notifications.service.send(emailChangedTopic, send)
    await notifications.flush()

    expect(notifications.emails).toHaveLength(1)
  })

  it('refuses a payload it cannot render before anything is queued', () => {
    const notifications = notificationsOf()

    expect(() =>
      notifications.service.send(emailChangedTopic, {
        ...send,
        payload: {
          ...send.payload,
          email: '',
        },
      }),
    ).toThrow()
    expect(notifications.queued).toEqual([])
  })
})
