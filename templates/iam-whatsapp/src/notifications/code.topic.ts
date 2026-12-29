import { defineTopic } from '@turystack/nestjs-notifications'

import { otpCodeNotificationSchema } from '@/entities/otp/index.js'
// turystack:if email_proof
import { codeEmail } from '@/notifications/emails/code.email.js'
// turystack:end
import { codeWhatsApp } from '@/notifications/whatsapp/code.whatsapp.js'

export const codeTopic = defineTopic({
  category: 'security',
  channels: {
// turystack:if email_proof
    email: {
      template: codeEmail,
    },
// turystack:end
    whatsapp: {
      template: codeWhatsApp,
    },
  },
  id: 'iam.code',
  mandatory: true,
  payload: otpCodeNotificationSchema,
  recipients: 'listed',
})
