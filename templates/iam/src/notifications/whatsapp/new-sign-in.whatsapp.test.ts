// turystack:file-if notice_whatsapp
import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'
import { MetaWhatsAppTransport } from '@turystack/nestjs-notifications/whatsapp'
import { describe, expect, it, vi } from 'vitest'

import { newSignInWhatsApp } from '@/notifications/whatsapp/new-sign-in.whatsapp.js'

async function sent(device: string | null) {
  const notifications = createNotificationsTestingModule({
    templates: [
      newSignInWhatsApp,
    ],
    whatsAppTemplates: {
      'iam.new_sign_in': {
        languages: 'pt_BR,en_US',
        name: 'new_sign_in',
      },
    },
  })

  await notifications.channels.send(
    newSignInWhatsApp,
    {
      device,
    },
    {
      identifier: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
      locale: 'pt-br',
      to: '+55 11 98765-4321',
    },
  )

  return notifications.whatsApp
}

function bodyWith(text: string) {
  return [
    {
      parameters: [
        {
          text,
          type: 'text',
        },
      ],
      type: 'body',
    },
  ]
}

describe('newSignInWhatsApp', () => {
  it('names the device in the body, in the reader’s language', async () => {
    await expect(sent('Chrome on macOS')).resolves.toEqual([
      expect.objectContaining({
        components: bodyWith('Chrome on macOS'),
        language: 'pt_BR',
        name: 'new_sign_in',
        template: 'iam.new_sign_in',
        to: '5511987654321',
      }),
    ])
  })

  it('fills the variable when the browser named no device', async () => {
    await expect(sent(null)).resolves.toEqual([
      expect.objectContaining({
        components: bodyWith('—'),
      }),
    ])
  })

  it('refuses to deliver through Meta without a template name, naming the variable', () => {
    expect(() =>
      createNotificationsTestingModule({
        templates: [
          newSignInWhatsApp,
        ],
        whatsAppTransport: new MetaWhatsAppTransport({
          accessToken: 'test-token',
          fetch: vi.fn(),
          phoneNumberId: '106540352242922',
        }),
      }),
    ).toThrow(/WHATSAPP_NEW_SIGN_IN_TEMPLATE_NAME/u)
  })
})
