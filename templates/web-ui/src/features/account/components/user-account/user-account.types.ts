import type { LoadedProps } from '@turystack/react-ui'
import type { ReactNode } from 'react'

import type { UserAccountDeletionCardProps } from '@/features/account/components/user-account-deletion-card/user-account-deletion-card.types.js'
import type { UserAccountMenuProps } from '@/features/account/components/user-account-menu/user-account-menu.types.js'
import type {
  // turystack:if company
  UserAccountManagement,
  // turystack:end
  UserAccountSettingsSectionId,
} from '@/features/account/components/user-account-settings/user-account-settings.types.js'
// turystack:if email_verification
import type { UserContactVerificationProps } from '@/features/account/components/user-contact-verification/user-contact-verification.types.js'
// turystack:end
import type { UserDetailsCardProps } from '@/features/account/components/user-details-card/user-details-card.types.js'
// turystack:if email_proof
import type { UserEmailSettingProps } from '@/features/account/components/user-email-setting/user-email-setting.types.js'
// turystack:end
// turystack:if phone_proof
import type { UserPhoneSettingProps } from '@/features/account/components/user-phone-setting/user-phone-setting.types.js'
// turystack:end
// turystack:if sign_in_password
import type { UserSecurityCardProps } from '@/features/account/components/user-security-card/user-security-card.types.js'
// turystack:end
import type { UserSessionListProps } from '@/features/account/components/user-session-list/user-session-list.types.js'
// turystack:if sign_in_social
import type { UserSocialIdentitiesCardProps } from '@/features/account/components/user-social-identities-card/user-social-identities-card.types.js'
// turystack:end
import type { UserProfile } from '@/register.js'

/** The person's own security, as the app reads and writes it through its SDK. */
export type UserAccountSecurity = {
// turystack:if sign_in_password
  changePassword: UserSecurityCardProps['onChangePassword']
// turystack:end
  // turystack:if email_proof
  confirmEmailChange: UserEmailSettingProps['onConfirmEmailChange']
  // turystack:end
  // turystack:if phone_proof
  confirmPhoneChange: UserPhoneSettingProps['onConfirmPhoneChange']
  // turystack:end
  // turystack:if email_proof
  requestEmailChange: UserEmailSettingProps['onRequestEmailChange']
  // turystack:end
  // turystack:if phone_proof
  requestPhoneChange: UserPhoneSettingProps['onRequestPhoneChange']
  // turystack:end
  revokeOtherSessions: UserSessionListProps['onRevokeOtherSessions']
  revokeSession: UserSessionListProps['onRevokeSession']
// turystack:if email_verification
  sendVerificationCode: UserContactVerificationProps['onSendVerificationCode']
// turystack:end
  sessions: UserSessionListProps['sessions']
  // turystack:if sign_in_social
  unlinkSocialIdentity: UserSocialIdentitiesCardProps['onUnlinkSocialIdentity']
  // turystack:end
// turystack:if email_verification
  verifyContact: UserContactVerificationProps['onVerifyContact']
// turystack:end
}

export type UserAccountProps = Pick<
  UserAccountMenuProps,
  'onEndSession' | 'profile'
> &
  Pick<
    UserDetailsCardProps,
    'audience' | 'avatarUpload' | 'onUpdateProfile'
  > &
  Pick<LoadedProps<UserProfile>, 'outcome'> & {
    /** The deletion of the person's own account, at the end of the profile; without it the profile holds none. */
    deletion?: Omit<UserAccountDeletionCardProps, 'audience'>
    /** The language field of the Preferences, where the repository has more than one. */
    languageSetting?: ReactNode
    // turystack:if company
    /** What the app manages for the session — such as its organization — as sections of the settings after the person's own. */
    management?: UserAccountManagement
    // turystack:end
    // turystack:if notice_preference
    /** Where the person's notices reach them, as the app reads and saves it; without it the settings hold no Notifications. */
    notifications?: ReactNode
    // turystack:end
    /**
     * The section on screen changed — `undefined` once the settings close —
     * so the app reads what only a section shows while it is there.
     */
    onShownSectionChange?: (
      section: UserAccountSettingsSectionId | undefined,
    ) => void
    /** The audience's security; without it the settings hold no Security and no Sessions. */
    security?: UserAccountSecurity
  }

export type UserAccountProfileReadProps = Pick<UserAccountProps, 'outcome'> & {
  children: (profile: UserProfile) => ReactNode
}
