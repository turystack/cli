import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'
import { describe, expect, it } from 'vitest'

import { codeTopic } from '@/notifications/code.topic.js'

function notificationsOf() {
  return createNotificationsTestingModule({
    topics: [
      codeTopic,
    ],
// turystack:if phone_proof
    whatsAppTemplates: {
      'iam.code': {
        languages: 'pt_BR',
        name: 'sign_in_code',
      },
    },
// turystack:end
  })
}

const send = {
  identifier: 'otp_00UTbTj2G02x1IssiKt1PhOS',
  payload: {
    code: '123456',
    purpose: '__OTP_PURPOSE__' as const,
  },
  recipient_contacts: [
    {
// turystack:if email_proof
      email: 'ana@acme.test',
// turystack:else
      phone: '+5511998877665',
// turystack:end
      locale: 'pt-br',
    },
  ],
}

describe('codeTopic', () => {
// turystack:if email_proof
  it('e-mails the code to the contact, never to the inbox', async () => {
    const notifications = notificationsOf()

    notifications.service.send(codeTopic, send)
    await notifications.flush()

    expect(notifications.emails).toEqual([
      expect.objectContaining({
        template: 'iam.code',
        to: [
          'ana@acme.test',
        ],
      }),
    ])
    expect(notifications.emails[0]?.html).toContain('>123456<')
    expect(notifications.stores.inbox.records).toEqual([])
  })

  it('sends a redelivered notification once', async () => {
    const notifications = notificationsOf()

    notifications.service.send(codeTopic, send)
    await notifications.flush()
    notifications.service.send(codeTopic, send)
    await notifications.flush()

    expect(notifications.emails).toHaveLength(1)
  })

// turystack:else
  it('sends the code to the WhatsApp of the contact, once and never to the inbox', async () => {
    const notifications = notificationsOf()

    notifications.service.send(codeTopic, send)
    await notifications.flush()
    notifications.service.send(codeTopic, send)
    await notifications.flush()

    expect(notifications.whatsApp).toEqual([
      expect.objectContaining({
        template: 'iam.code',
        to: '5511998877665',
      }),
    ])
    expect(notifications.stores.inbox.records).toEqual([])
  })

// turystack:end
  it('refuses a payload it cannot render before anything is queued', () => {
    const notifications = notificationsOf()

    expect(() =>
      notifications.service.send(codeTopic, {
        ...send,
        payload: {
          ...send.payload,
          code: '',
        },
      }),
    ).toThrow()
    expect(notifications.queued).toEqual([])
  })
})
