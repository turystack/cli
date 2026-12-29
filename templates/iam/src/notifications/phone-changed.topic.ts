// turystack:file-if email_proof && phone_proof
import { defineTopic } from '@turystack/nestjs-notifications'

import { userPhoneChangedNotificationSchema } from '@/entities/user/index.js'
import { phoneChangedEmail } from '@/notifications/emails/phone-changed.email.js'

export const phoneChangedTopic = defineTopic({
  category: 'security',
  channels: {
    email: {
      template: phoneChangedEmail,
    },
  },
  id: 'iam.phone_changed',
  mandatory: true,
  payload: userPhoneChangedNotificationSchema,
  recipients: 'listed',
})
