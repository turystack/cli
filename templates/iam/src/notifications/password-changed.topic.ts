// turystack:file-if sign_in_password && notice_email
import { defineTopic } from '@turystack/nestjs-notifications'

import { userPasswordChangedNotificationSchema } from '@/entities/user/index.js'
import { passwordChangedEmail } from '@/notifications/emails/password-changed.email.js'

export const passwordChangedTopic = defineTopic({
  category: 'security',
  channels: {
    email: {
      template: passwordChangedEmail,
    },
  },
  id: 'iam.password_changed',
  mandatory: true,
  payload: userPasswordChangedNotificationSchema,
  recipients: 'listed',
})
