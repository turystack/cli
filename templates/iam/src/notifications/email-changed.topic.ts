// turystack:file-if email_proof
import { defineTopic } from '@turystack/nestjs-notifications'

import { userEmailChangedNotificationSchema } from '@/entities/user/index.js'
import { emailChangedEmail } from '@/notifications/emails/email-changed.email.js'

export const emailChangedTopic = defineTopic({
  category: 'security',
  channels: {
    email: {
      template: emailChangedEmail,
    },
  },
  id: 'iam.email_changed',
  mandatory: true,
  payload: userEmailChangedNotificationSchema,
  recipients: 'listed',
})
