// turystack:file-if invite_email || invite_whatsapp
import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'
import { describe, expect, it } from 'vitest'

import { invitationTopic } from '@/notifications/invitation.topic.js'

function notificationsOf() {
  return createNotificationsTestingModule({
    topics: [
      invitationTopic,
    ],
// turystack:if invite_whatsapp
    whatsAppTemplates: {
      'iam.invitation': {
        languages: 'pt_BR',
        name: 'invitation',
      },
    },
// turystack:end
  })
}

const send = {
  identifier: 'inv_00UTbTGAj02vptbQdLyYx7M8',
  payload: {
    link: 'https://auth.acme.test/invitation?token=t',
    organization_name: 'Acme Viagens',
    token: 't',
  },
  recipient_contacts: [
// turystack:if invite_email
    {
      email: 'ana@acme.test',
      locale: 'pt-br',
    },
// turystack:else
    {
      locale: 'pt-br',
      phone: '+5511998877660',
    },
// turystack:end
  ],
}

describe('invitationTopic', () => {
// turystack:if invite_whatsapp
  it('reaches the number invited, by WhatsApp alone', async () => {
    const notifications = notificationsOf()

    notifications.service.send(invitationTopic, {
      ...send,
      recipient_contacts: [
        {
          locale: 'pt-br',
          phone: '+5511998877660',
        },
      ],
    })
    await notifications.flush()

    expect(notifications.whatsApp).toEqual([
      expect.objectContaining({
        template: 'iam.invitation',
        to: '5511998877660',
      }),
    ])
    expect(notifications.emails).toEqual([])
  })

// turystack:end
// turystack:if invite_email
  it('links the acceptance for the address invited', async () => {
    const notifications = notificationsOf()

    notifications.service.send(invitationTopic, send)
    await notifications.flush()

    expect(notifications.emails).toEqual([
      expect.objectContaining({
        template: 'iam.invitation',
        to: [
          'ana@acme.test',
        ],
      }),
    ])
    expect(notifications.emails[0]?.html).toContain('https://auth.acme.test/invitation?token=t')
    expect(notifications.stores.inbox.records).toEqual([])
  })

  it('sends a redelivered notification once', async () => {
    const notifications = notificationsOf()

    notifications.service.send(invitationTopic, send)
    await notifications.flush()
    notifications.service.send(invitationTopic, send)
    await notifications.flush()

    expect(notifications.emails).toHaveLength(1)
  })

// turystack:end
  it('refuses a payload it cannot render before anything is queued', () => {
    const notifications = notificationsOf()

    expect(() =>
      notifications.service.send(invitationTopic, {
        ...send,
        payload: {
          ...send.payload,
          link: '',
        },
      }),
    ).toThrow()
    expect(notifications.queued).toEqual([])
  })
})
