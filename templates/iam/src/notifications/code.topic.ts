import { defineTopic } from '@turystack/nestjs-notifications'

import { otpCodeNotificationSchema } from '@/entities/otp/index.js'
import { codeEmail } from '@/notifications/emails/code.email.js'

export const codeTopic = defineTopic({
  category: 'security',
  channels: {
    email: {
      template: codeEmail,
    },
  },
  id: 'iam.code',
  mandatory: true,
  payload: otpCodeNotificationSchema,
  recipients: 'listed',
})
