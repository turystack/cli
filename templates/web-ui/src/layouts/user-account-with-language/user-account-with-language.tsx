import { UserAccount } from '@/features/account/components/user-account/user-account.js'
import { useUserProfileLocaleChange } from '@/features/account/hooks/use-user-profile-locale/use-user-profile-locale.js'
import { ApplicationLanguageSetting } from '@/features/application/components/application-language-setting/application-language-setting.js'
import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import type { UserAccountWithLanguageProps } from '@/layouts/user-account-with-language/user-account-with-language.types.js'

/**
 * The account of a repository with more than one language: the Preferences
 * gain a language field, which switches the screen at once and saves to the
 * profile after; a save the API refused puts the language back and says
 * why. The language lives there only — never in the account menu (owner,
 * 2026-12-04).
 *
 * ```tsx
 * <UserAccountWithLanguage
 *   audience="__ROLE_APP__"
 *   avatarUpload={avatarUpload}
 *   locale={account.locale}
 *   onEndSession={account.signOut}
 *   onUpdateProfile={updateProfile}
 *   outcome={account.outcome}
 *   profile={account.profile}
 * />
 * ```
 */
export function UserAccountWithLanguage({
  locale,
  ...account
}: UserAccountWithLanguageProps) {
  const change = useUserProfileLocaleChange(locale)
  const update = usePermissionReason([
    `${account.audience}:profile.update`,
  ])

  return (
    <UserAccount
      {...account}
      languageSetting={
        <ApplicationLanguageSetting
          disabledReason={update.reason}
          onChange={change.change}
          refused={change.refused}
        />
      }
    />
  )
}
