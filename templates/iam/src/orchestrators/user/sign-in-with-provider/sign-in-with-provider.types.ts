// turystack:file-if sign_in_social
// turystack:if open_sign_up && sign_up_phone_code
import type { OtpCode } from '@/entities/otp/index.js'
// turystack:end
// turystack:if company && open_sign_up
import type { Organization } from '@/entities/organization/index.js'
// turystack:end
// turystack:if open_sign_up
import type { User } from '@/entities/user/index.js'
// turystack:end
import type { UserSocialIdentityProfile } from '@/entities/user-social-identity/index.js'
// turystack:if open_sign_up
import type { VerifySignUpClientInput } from '@/use-cases/session/verify-sign-up-client/index.js'

export type SignInWithProviderOrchestratorInput = VerifySignUpClientInput &
  UserSocialIdentityProfile &
  Pick<User, 'locale'> & {
// turystack:if phone_required
    // Asked of whoever opens an account.
    phone?: User['phone']
// turystack:end
// turystack:if sign_up_phone_code
    phone_code?: OtpCode
// turystack:end
// turystack:if company
    // Asked for on the sign-up: an account that belongs to no customer founds an organization.
    sign_up?: boolean
// turystack:end
    time_zone?: User['time_zone']
  }
// turystack:if company

export type SignInWithProviderOrchestratorResult = {
  // The person already had an account, and it gained the organization.
  account_existed: boolean
  // The organization founded here; none in a plain sign-in.
  organization_id?: Organization['organization_id']
  user: User
}
// turystack:end
// turystack:else

export type SignInWithProviderOrchestratorInput = UserSocialIdentityProfile
// turystack:end
