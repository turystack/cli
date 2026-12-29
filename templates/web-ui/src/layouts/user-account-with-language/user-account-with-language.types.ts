import type { UserAccountProps } from '@/features/account/components/user-account/user-account.types.js'
import type { UserProfileLocaleSave } from '@/features/account/hooks/use-user-profile-locale/use-user-profile-locale.types.js'

export type UserAccountWithLanguageProps = Omit<
  UserAccountProps,
  'languageSetting'
> & {
  /** The app's save of the language, and what the profile holds. */
  locale: UserProfileLocaleSave
}
