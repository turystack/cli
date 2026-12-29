// turystack:file-if notice
import { defineTopic } from '@turystack/nestjs-notifications'

import { sessionNewSignInNotificationSchema } from '@/entities/session/index.js'
// turystack:if notice_email
import { newSignInEmail } from '@/notifications/emails/new-sign-in.email.js'
// turystack:end
// turystack:if notice_whatsapp
import { newSignInWhatsApp } from '@/notifications/whatsapp/new-sign-in.whatsapp.js'
// turystack:end

export const newSignInTopic = defineTopic({
  category: 'security',
  channels: {
// turystack:if notice_email
    email: {
      template: newSignInEmail,
    },
// turystack:end
// turystack:if notice_in_app
    inApp: true,
// turystack:end
// turystack:if notice_realtime
    realtime: true,
// turystack:end
// turystack:if notice_whatsapp
    whatsapp: {
      template: newSignInWhatsApp,
    },
// turystack:end
  },
  id: 'iam.new_sign_in',
  payload: sessionNewSignInNotificationSchema,
// turystack:if notice_preference
  recipients: 'listed',
// turystack:end
})
