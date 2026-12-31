// turystack:file-if sign_up_form
import type { Organization } from '@/entities/organization/index.js'
// turystack:if sign_up_email_code || sign_up_phone_code
import type { OtpCode } from '@/entities/otp/index.js'
// turystack:end
// turystack:if sign_in_password && sign_up_email_code || sign_in_password && sign_up_phone_code
import type { SessionMethod } from '@/entities/session/index.js'
// turystack:end
// turystack:if sign_in_password
import type { Password, User } from '@/entities/user/index.js'
// turystack:else
import type { User } from '@/entities/user/index.js'
// turystack:end
import type { VerifySignUpClientInput } from '@/use-cases/session/verify-sign-up-client/index.js'

export type SignUpOrchestratorInput = VerifySignUpClientInput &
// turystack:if email_required && !phone_required
  Pick<User, 'email' | 'locale' | 'name'> & {
// turystack:end
// turystack:if email_required && phone_required
  Pick<User, 'email' | 'locale' | 'name' | 'phone'> & {
// turystack:end
// turystack:if !email_required
  Pick<User, 'locale' | 'name' | 'phone'> & {
// turystack:end
// turystack:if sign_up_email_code
    email_code: OtpCode
// turystack:end
    organization_name: Organization['name']
// turystack:if sign_in_password
    password: Password
// turystack:end
// turystack:if sign_up_phone_code
    phone_code: OtpCode
// turystack:end
    time_zone?: User['time_zone']
  }

export type SignUpOrchestratorResult = {
// turystack:if sign_in_password && sign_up_email_code || sign_in_password && sign_up_phone_code
  // How the person proved who they are.
  method: SessionMethod
// turystack:end
  organization_id: Organization['organization_id']
  user: User
}
