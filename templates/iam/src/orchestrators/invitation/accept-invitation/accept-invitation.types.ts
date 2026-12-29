import type { InvitationToken } from '@/entities/invitation/index.js'
// turystack:if invitation_code || sign_up_phone_code || invitation_email_code
import type { OtpCode } from '@/entities/otp/index.js'
// turystack:end
// turystack:if sign_in_password
import type { Password, User } from '@/entities/user/index.js'
// turystack:else
import type { User } from '@/entities/user/index.js'
// turystack:end
// turystack:if sign_in_social
import type { UserSocialIdentityProfile } from '@/entities/user-social-identity/index.js'
// turystack:end
import type { VerifyOrganizationAdmissionInput } from '@/use-cases/organization/verify-organization-admission/index.js'

export type AcceptInvitationOrchestratorInput = Pick<VerifyOrganizationAdmissionInput, 'transaction_id'> & {
// turystack:if invitation_code
  code?: OtpCode
// turystack:end
// turystack:if invitation_email
  // Asked of who arrives by their number: an account here has both.
  email?: User['email']
// turystack:end
// turystack:if invitation_email_code
  email_code?: OtpCode
// turystack:end
// turystack:if invitation_identifier
  // The contact of an account the person already has.
  identifier?: string
// turystack:end
  locale: User['locale']
// turystack:if account_form
  name?: User['name']
// turystack:end
// turystack:if sign_in_password
  password?: Password
// turystack:end
// turystack:if phone_required
  phone?: User['phone']
// turystack:end
// turystack:if sign_up_phone_code
  phone_code?: OtpCode
// turystack:end
// turystack:if account_form && sign_in_social
  // Who a provider says is accepting: with it, nothing else is asked to prove them.
  social_identity?: UserSocialIdentityProfile
// turystack:end
// turystack:if !account_form
  social_identity: UserSocialIdentityProfile
// turystack:end
  time_zone?: User['time_zone']
  token: InvitationToken
}
