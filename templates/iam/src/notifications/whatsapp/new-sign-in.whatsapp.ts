// turystack:file-if notice_whatsapp
import { defineWhatsApp } from '@turystack/nestjs-notifications/whatsapp'

// A utility template with one variable, the device. Its name and languages in WhatsApp Manager are each stage's.
export const newSignInWhatsApp = defineWhatsApp<{
  device: string | null
}>({
  components: (properties) => [
    {
      parameters: [
        {
          text: properties.device ?? '—',
          type: 'text',
        },
      ],
      type: 'body',
    },
  ],
  env: {
    languages: 'WHATSAPP_NEW_SIGN_IN_TEMPLATE_LANGUAGES',
    name: 'WHATSAPP_NEW_SIGN_IN_TEMPLATE_NAME',
  },
  id: 'iam.new_sign_in',
})
