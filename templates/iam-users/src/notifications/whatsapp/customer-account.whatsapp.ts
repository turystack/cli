// turystack:file-if customer_notice_whatsapp
import { defineWhatsApp } from '@turystack/nestjs-notifications/whatsapp'

// A utility template with no variable. Its name and languages in WhatsApp Manager are each stage's.
export const customerAccountWhatsApp = defineWhatsApp<{
  user_id: string
}>({
  components: () => [],
  env: {
    languages: 'WHATSAPP_CUSTOMER_ACCOUNT_TEMPLATE_LANGUAGES',
    name: 'WHATSAPP_CUSTOMER_ACCOUNT_TEMPLATE_NAME',
  },
  id: 'iam.customer_account',
})
