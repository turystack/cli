import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'
import { MetaWhatsAppTransport } from '@turystack/nestjs-notifications/whatsapp'
import { describe, expect, it, vi } from 'vitest'

import { codeWhatsApp } from '@/notifications/whatsapp/code.whatsapp.js'

const approved = {
  'iam.code': {
    languages: 'pt_BR,en_US',
    name: 'sign_in_code',
  },
}

const code = {
  parameters: [
    {
      text: '123456',
      type: 'text',
    },
  ],
}

describe('codeWhatsApp', () => {
  it('sends the code in the body and in the copy-code button, in the reader’s language', async () => {
    const notifications = createNotificationsTestingModule({
      templates: [
        codeWhatsApp,
      ],
      whatsAppTemplates: approved,
    })

    await notifications.channels.send(
      codeWhatsApp,
      {
        code: '123456',
      },
      {
        identifier: 'otp_00UTbTj2G02x1IssiKt1PhOS',
        locale: 'pt-br',
        to: '+55 11 98765-4321',
      },
    )

    expect(notifications.whatsApp).toEqual([
      expect.objectContaining({
        components: [
          {
            ...code,
            type: 'body',
          },
          {
            ...code,
            index: '0',
            sub_type: 'url',
            type: 'button',
          },
        ],
        language: 'pt_BR',
        name: 'sign_in_code',
        template: 'iam.code',
        to: '5511987654321',
      }),
    ])
  })

  it('refuses to deliver through Meta without a template name, naming the variable', () => {
    expect(() =>
      createNotificationsTestingModule({
        templates: [
          codeWhatsApp,
        ],
        whatsAppTransport: new MetaWhatsAppTransport({
          accessToken: 'test-token',
          fetch: vi.fn(),
          phoneNumberId: '106540352242922',
        }),
      }),
    ).toThrow(/WHATSAPP_OTP_TEMPLATE_NAME/u)
  })
})
