// turystack:if email_proof
import type { UserEmailSettingProps } from '@/features/account/components/user-email-setting/user-email-setting.types.js'
// turystack:end
// turystack:if phone_proof
import type { UserPhoneSettingProps } from '@/features/account/components/user-phone-setting/user-phone-setting.types.js'
// turystack:end
import type { UserAvatarUpload } from '@/features/account/hooks/use-user-avatar-file/use-user-avatar-file.types.js'
import type { UserProfile, UserProfileChange } from '@/register.js'
import type { ApplicationSettingRowProps } from '@/ui/application-setting-row/application-setting-row.types.js'

export type UserDetailsCardProps = {
  /** The app's audience, whose keys open the person's own actions. */
  audience: string
  /** How the app sends a new photo to its storage. */
  avatarUpload: UserAvatarUpload
// turystack:if email_proof
  /** The e-mail change of the audience; without it the address is a row to read. */
  emailChange?: Pick<
    UserEmailSettingProps,
    'onConfirmEmailChange' | 'onRequestEmailChange'
  >
// turystack:end
  /** A save of the card's settings, handed to the app; it settles with the save. */
  onUpdateProfile: (change: UserProfileChange) => Promise<unknown>
  // turystack:if phone_proof
  /** The phone change of the audience; without it the number is a row to read. */
  phoneChange?: Pick<
    UserPhoneSettingProps,
    'onConfirmPhoneChange' | 'onRequestPhoneChange'
  >
  // turystack:end
  profile: UserProfile
}

/** A fact the person reads here and changes nowhere here: no action at all. */
export type UserDetailsReadOnlyRowProps = Pick<
  ApplicationSettingRowProps,
  'icon' | 'label'
> & {
  value: string
}
