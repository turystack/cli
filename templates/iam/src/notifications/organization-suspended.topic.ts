// turystack:file-if company && notice_email
import { defineTopic } from '@turystack/nestjs-notifications'

import { organizationSuspendedNotificationSchema } from '@/entities/organization/index.js'
import { PERMISSION } from '@/entities/permission/index.js'
import { organizationSuspendedEmail } from '@/notifications/emails/organization-suspended.email.js'

export const organizationSuspendedTopic = defineTopic({
  category: 'security',
  channels: {
    email: {
      template: organizationSuspendedEmail,
    },
  },
  id: 'iam.organization_suspended',
  mandatory: true,
  payload: organizationSuspendedNotificationSchema,
  permission: PERMISSION.console.organization.update,
  recipients: 'team',
})
