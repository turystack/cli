// turystack:file-if customer_notice_whatsapp
import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'
import { MetaWhatsAppTransport } from '@turystack/nestjs-notifications/whatsapp'
import { describe, expect, it, vi } from 'vitest'

import { customerAccountWhatsApp } from '@/notifications/whatsapp/customer-account.whatsapp.js'

describe('customerAccountWhatsApp', () => {
  it('sends the template of the stage, in the reader’s language', async () => {
    const notifications = createNotificationsTestingModule({
      templates: [
        customerAccountWhatsApp,
      ],
      whatsAppTemplates: {
        'iam.customer_account': {
          languages: 'pt_BR,en_US',
          name: 'customer_account',
        },
      },
    })

    await notifications.channels.send(
      customerAccountWhatsApp,
      {
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
      },
      {
        identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8',
        locale: 'pt-br',
        to: '+55 11 98765-4321',
      },
    )

    expect(notifications.whatsApp).toEqual([
      expect.objectContaining({
        components: [],
        language: 'pt_BR',
        name: 'customer_account',
        to: '5511987654321',
      }),
    ])
  })

  it('refuses to deliver through Meta without a template name, naming the variable', () => {
    expect(() =>
      createNotificationsTestingModule({
        templates: [
          customerAccountWhatsApp,
        ],
        whatsAppTransport: new MetaWhatsAppTransport({
          accessToken: 'test-token',
          fetch: vi.fn(),
          phoneNumberId: '106540352242922',
        }),
      }),
    ).toThrow(/WHATSAPP_CUSTOMER_ACCOUNT_TEMPLATE_NAME/u)
  })
})
