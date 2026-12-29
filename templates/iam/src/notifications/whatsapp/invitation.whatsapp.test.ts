// turystack:file-if invite_whatsapp
import { createNotificationsTestingModule } from '@turystack/nestjs-notifications/testing'
import { MetaWhatsAppTransport } from '@turystack/nestjs-notifications/whatsapp'
import { describe, expect, it, vi } from 'vitest'

import { invitationWhatsApp } from '@/notifications/whatsapp/invitation.whatsapp.js'

describe('invitationWhatsApp', () => {
  it('fills the button that opens the invitation, in the reader’s language', async () => {
    const notifications = createNotificationsTestingModule({
      templates: [
        invitationWhatsApp,
      ],
      whatsAppTemplates: {
        'iam.invitation': {
          languages: 'pt_BR,en_US',
          name: 'invitation',
        },
      },
    })

    await notifications.channels.send(
      invitationWhatsApp,
      {
        link: 'https://auth.acme.test/invitation?token=the-token',
// turystack:if company
        organization_name: 'Acme Viagens',
// turystack:end
        token: 'the-token',
      },
      {
        identifier: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
        locale: 'pt-br',
        to: '+55 11 99887-7660',
      },
    )

    expect(notifications.whatsApp).toEqual([
      expect.objectContaining({
        components: [
// turystack:if company
          {
            parameters: [
              {
                text: 'Acme Viagens',
                type: 'text',
              },
            ],
            type: 'body',
          },
// turystack:end
          {
            index: '0',
            parameters: [
              {
                text: 'the-token',
                type: 'text',
              },
            ],
            sub_type: 'url',
            type: 'button',
          },
        ],
        language: 'pt_BR',
        name: 'invitation',
        template: 'iam.invitation',
        to: '5511998877660',
      }),
    ])
  })

  it('refuses to deliver through Meta without a template name, naming the variable', () => {
    expect(() =>
      createNotificationsTestingModule({
        templates: [
          invitationWhatsApp,
        ],
        whatsAppTransport: new MetaWhatsAppTransport({
          accessToken: 'test-token',
          fetch: vi.fn(),
          phoneNumberId: '106540352242922',
        }),
      }),
    ).toThrow(/WHATSAPP_INVITATION_TEMPLATE_NAME/u)
  })
})
