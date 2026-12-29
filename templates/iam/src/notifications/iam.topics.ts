import type { AnyTopic } from '@turystack/nestjs-notifications'

import { codeTopic } from '@/notifications/code.topic.js'
// turystack:if customer_by_team
import { customerAccountTopic } from '@/notifications/customer-account.topic.js'
// turystack:end
// turystack:if email_proof
import { emailChangedTopic } from '@/notifications/email-changed.topic.js'
// turystack:end
// turystack:if invite_email || invite_whatsapp
import { invitationTopic } from '@/notifications/invitation.topic.js'
// turystack:end
// turystack:if notice
import { newSignInTopic } from '@/notifications/new-sign-in.topic.js'
// turystack:end
// turystack:if company && notice_email
import { organizationSuspendedTopic } from '@/notifications/organization-suspended.topic.js'
// turystack:end
// turystack:if sign_in_password && notice_email
import { passwordChangedTopic } from '@/notifications/password-changed.topic.js'
// turystack:end
// turystack:if email_proof && phone_proof
import { phoneChangedTopic } from '@/notifications/phone-changed.topic.js'
// turystack:end

export const iamTopics: readonly AnyTopic[] = [
  codeTopic,
// turystack:if customer_by_team
  customerAccountTopic,
// turystack:end
// turystack:if email_proof
  emailChangedTopic,
// turystack:end
// turystack:if invite_email || invite_whatsapp
  invitationTopic,
// turystack:end
// turystack:if notice
  newSignInTopic,
// turystack:end
// turystack:if company && notice_email
  organizationSuspendedTopic,
// turystack:end
// turystack:if sign_in_password && notice_email
  passwordChangedTopic,
// turystack:end
// turystack:if email_proof && phone_proof
  phoneChangedTopic,
// turystack:end
]
