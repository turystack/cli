// turystack:file-if invite_email || invite_whatsapp
import { defineTopic } from '@turystack/nestjs-notifications'

import { invitationNotificationSchema } from '@/entities/invitation/index.js'
// turystack:if invite_email
import { invitationEmail } from '@/notifications/emails/invitation.email.js'
// turystack:end
// turystack:if invite_whatsapp
import { invitationWhatsApp } from '@/notifications/whatsapp/invitation.whatsapp.js'
// turystack:end

export const invitationTopic = defineTopic({
  category: 'team',
  channels: {
// turystack:if invite_email
    email: {
      template: invitationEmail,
    },
// turystack:end
// turystack:if invite_whatsapp
    whatsapp: {
      template: invitationWhatsApp,
    },
// turystack:end
  },
  id: 'iam.invitation',
  mandatory: true,
  payload: invitationNotificationSchema,
  recipients: 'listed',
})
