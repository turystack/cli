import { useDisclosure } from '@turystack/react-hooks'
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import {
  AccountMenu,
  type AccountMenuItem,
  Confirm,
} from '@turystack/react-ui'
import { useTranslations } from 'use-intl'

import type { UserAccountMenuProps } from '@/features/account/components/user-account-menu/user-account-menu.types.js'
import { USER_ACCOUNT_SECTION_ICONS } from '@/features/account/components/user-account-settings/user-account-settings.constants.js'
import { reportError } from '@/support/report-error/report-error.js'

/**
 * Who is signed in, the way to each section of their settings, how the
 * screen looks and the way out — React UI's `AccountMenu`, as the avatar at
 * the end of the header, in every app. The language is not here: it is a
 * field of the Preferences only (owner, 2026-12-04).
 *
 * Before the profile arrives — or when it cannot be read — the menu still
 * offers the settings and the way out, under the account's generic name. Who
 * has no photo, or one that does not load, is shown by their initials.
 *
 * Under the sections, the Appearance (System, Light, Dark): a pill of
 * segments that applies at once and leaves the menu open.
 *
 * Signing out asks first, as every action does, then is the app's call: it
 * asks the audience's API to end the session and, once it has (or the
 * session was already gone), sends the browser back through sign-in. A
 * sign-out the API could not complete rejects, and the confirmation stays
 * open saying why: the session is still alive at the API, and pretending
 * otherwise would leave it open behind them.
 */
export function UserAccountMenu({
  onEndSession,
  onOpenSettings,
  profile,
  sections,
}: UserAccountMenuProps) {
  const t = useTranslations('app.account')
  const tAccount = useTranslations('iam.account')
  const errorText = useErrorText()
  const signingOut = useDisclosure()

  async function handleConfirmSignOut() {
    try {
      await onEndSession()
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
      }

      throw new Error(errorText(error))
    }
  }

  const items: AccountMenuItem[] = sections.map((section) => {
    const Icon = USER_ACCOUNT_SECTION_ICONS[section]

    return {
      id: section,
      label: tAccount(`${section}.label`),
      leftSection: <Icon size={16} />,
      onSelect: () => onOpenSettings(section),
    }
  })

  return (
    <>
      <AccountMenu
        appearance
        greeting={profile !== undefined}
        items={items}
        onSignOut={signingOut.on}
        trigger="avatar"
        user={{
          avatarSrc: profile?.user.avatar_url,
          email: profile?.user.__PRIMARY_CONTACT__ ?? '',
          name: profile?.user.name ?? tAccount('group'),
        }}
      />
      <Confirm
        confirmText={t('signOut')}
        description={t('signOutDescription')}
        onClose={signingOut.off}
        onConfirm={handleConfirmSignOut}
        open={signingOut.value}
        title={t('signOutTitle')}
      />
    </>
  )
}
