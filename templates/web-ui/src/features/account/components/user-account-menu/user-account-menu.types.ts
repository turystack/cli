import type { UserAccountSectionId } from '@/features/account/components/user-account-settings/user-account-settings.types.js'
import type { UserProfile } from '@/register.js'

export type UserAccountMenuProps = {
  /** The person picked a section: the app opens its settings there. */
  onOpenSettings: (section: UserAccountSectionId) => void
  /**
   * The app ends the session and sends the browser to sign-in; it rejects
   * when the API could not sign the person out, and the confirmation says so.
   */
  onEndSession: () => Promise<unknown>
  /** Who is signed in; absent until the app's read arrives. */
  profile?: UserProfile
  /** The sections the app's settings hold, in the order the menu lists them. */
  sections: readonly UserAccountSectionId[]
}
