import {
// turystack:if notice_preference
  BellIcon,
// turystack:end
// turystack:if sign_in_password
  KeyRoundIcon,
// turystack:end
  LaptopIcon,
  SlidersHorizontalIcon,
  UserRoundIcon,
} from '@turystack/react-icons'

import type { UserAccountSectionId } from '@/features/account/components/user-account-settings/user-account-settings.types.js'

/** Every section the account's settings may hold, in the order the rail and the menu list them. */
export const USER_ACCOUNT_SECTIONS: readonly UserAccountSectionId[] = [
  'profile',
  'preferences',
// turystack:if notice_preference
  'notifications',
// turystack:end
// turystack:if sign_in_password
  'security',
// turystack:end
  'sessions',
]

/** The mark beside each section, in the rail and in the menu. */
export const USER_ACCOUNT_SECTION_ICONS: Record<
  UserAccountSectionId,
  typeof UserRoundIcon
> = {
// turystack:if notice_preference
  notifications: BellIcon,
// turystack:end
  preferences: SlidersHorizontalIcon,
  profile: UserRoundIcon,
// turystack:if sign_in_password
  security: KeyRoundIcon,
// turystack:end
  sessions: LaptopIcon,
}
