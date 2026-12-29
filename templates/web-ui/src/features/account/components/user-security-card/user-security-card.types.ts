// turystack:file-if sign_in_password
// turystack:if email_verification
import type { UserContactVerificationProps } from '@/features/account/components/user-contact-verification/user-contact-verification.types.js'
// turystack:end
import type { UserPasswordSettingProps } from '@/features/account/components/user-password-setting/user-password-setting.types.js'
// turystack:if !email_verification
import type { UserProfile } from '@/register.js'
// turystack:end

// turystack:if email_verification
/** The profile, and the calls its two settings make — the app's. */
// turystack:else
/** The profile, and the call that changes its password — the app's. */
// turystack:end
export type UserSecurityCardProps = Pick<
  UserPasswordSettingProps,
  'audience' | 'onChangePassword'
> &
  // turystack:if email_verification
  UserContactVerificationProps
  // turystack:else
  {
    profile: UserProfile
  }
  // turystack:end
