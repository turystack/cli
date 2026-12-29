import { defineWhatsAppAuthentication } from '@turystack/nestjs-notifications/whatsapp'

// Meta's authentication template with its copy-code button. Its name and languages in WhatsApp Manager are each stage's.
export const codeWhatsApp = defineWhatsAppAuthentication<{
  code: string
}>({
  code: (properties) => properties.code,
  env: {
    languages: 'WHATSAPP_OTP_TEMPLATE_LANGUAGES',
    name: 'WHATSAPP_OTP_TEMPLATE_NAME',
  },
  id: 'iam.code',
})
