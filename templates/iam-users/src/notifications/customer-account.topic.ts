// turystack:file-if customer_by_team
import { defineTopic } from '@turystack/nestjs-notifications'

import { userCustomerAccountNotificationSchema } from '@/entities/user/index.js'
// turystack:if customer_notice_email
import { customerAccountEmail } from '@/notifications/emails/customer-account.email.js'
// turystack:else
import { customerAccountWhatsApp } from '@/notifications/whatsapp/customer-account.whatsapp.js'
// turystack:end

export const customerAccountTopic = defineTopic({
  category: 'account',
  channels: {
// turystack:if customer_notice_email
    email: {
      template: customerAccountEmail,
    },
// turystack:else
    whatsapp: {
      template: customerAccountWhatsApp,
    },
// turystack:end
  },
  id: 'iam.customer_account',
  mandatory: true,
  payload: userCustomerAccountNotificationSchema,
  recipients: 'listed',
})
