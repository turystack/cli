// turystack:file-if customer_by_team
import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'
import { describe, expect, it } from 'vitest'

import { customerAccountTopic } from '@/notifications/customer-account.topic.js'

const send = {
  identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  payload: {
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  },
  recipient_contacts: [
    {
// turystack:if customer_notice_email
      email: 'bia@acme.test',
// turystack:else
      phone: '+5511987654321',
// turystack:end
      locale: 'pt-br',
    },
  ],
}

describe('customerAccountTopic', () => {
  it('tells the person of the account once, whatever they turned off', async () => {
    const notifications = createNotificationsTestingModule({
      topics: [
        customerAccountTopic,
      ],
// turystack:if customer_notice_whatsapp
      whatsAppTemplates: {
        'iam.customer_account': {
          languages: 'pt_BR',
          name: 'customer_account',
        },
      },
// turystack:end
    })

    notifications.service.send(customerAccountTopic, send)
    await notifications.flush()
    notifications.service.send(customerAccountTopic, send)
    await notifications.flush()

    expect(customerAccountTopic.mandatory).toBe(true)
// turystack:if customer_notice_email
    expect(notifications.emails).toEqual([
      expect.objectContaining({
        template: 'iam.customer_account',
        to: [
          'bia@acme.test',
        ],
      }),
    ])
// turystack:else
    expect(notifications.whatsApp).toEqual([
      expect.objectContaining({
        template: 'iam.customer_account',
        to: '5511987654321',
      }),
    ])
// turystack:end
  })
})
