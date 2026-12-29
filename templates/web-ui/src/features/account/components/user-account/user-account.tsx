// turystack:if email_verification && !sign_in_password
import { Card, Flex, Loaded, Unavailable } from '@turystack/react-ui'
// turystack:else
import { Flex, Loaded, Unavailable } from '@turystack/react-ui'
// turystack:end
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import type {
  UserAccountProfileReadProps,
  UserAccountProps,
} from '@/features/account/components/user-account/user-account.types.js'
import { UserAccountDeletionCard } from '@/features/account/components/user-account-deletion-card/user-account-deletion-card.js'
import { UserAccountMenu } from '@/features/account/components/user-account-menu/user-account-menu.js'
import { UserAccountSettings } from '@/features/account/components/user-account-settings/user-account-settings.js'
import { USER_ACCOUNT_SECTIONS } from '@/features/account/components/user-account-settings/user-account-settings.constants.js'
import type {
  UserAccountSectionId,
  UserAccountSettingsSectionId,
} from '@/features/account/components/user-account-settings/user-account-settings.types.js'
// turystack:if email_verification && !sign_in_password
import { UserContactVerification } from '@/features/account/components/user-contact-verification/user-contact-verification.js'
// turystack:end
import { UserDetailsCard } from '@/features/account/components/user-details-card/user-details-card.js'
import { UserPreferencesCard } from '@/features/account/components/user-preferences-card/user-preferences-card.js'
// turystack:if sign_in_password
import { UserSecurityCard } from '@/features/account/components/user-security-card/user-security-card.js'
// turystack:end
import { UserSessionList } from '@/features/account/components/user-session-list/user-session-list.js'
// turystack:if sign_in_social
import { UserSocialIdentitiesCard } from '@/features/account/components/user-social-identities-card/user-social-identities-card.js'
// turystack:end
import { ApplicationReadFailure } from '@/ui/application-read-failure/application-read-failure.js'

function isSectionOfEveryAudience(section: UserAccountSectionId) {
// turystack:if notice_preference
  return (
    section === 'profile' ||
    section === 'preferences' ||
    section === 'notifications'
  )
// turystack:else
  return section === 'profile' || section === 'preferences'
// turystack:end
}

function UserAccountProfileRead({
  children,
  outcome,
}: UserAccountProfileReadProps) {
  const t = useTranslations('iam.profile')

  return (
    <Loaded
      deniedSection={
        outcome.status === 'denied' ? (
          <Unavailable
            reason={outcome.reason}
            title={t('unavailable')}
          />
        ) : undefined
      }
      errorSection={
        outcome.status === 'error' ? (
          <ApplicationReadFailure
            error={outcome.error}
            onRetry={outcome.retry}
          />
        ) : undefined
      }
      outcome={outcome}
    >
      {children}
    </Loaded>
  )
}

/**
 * The account in the shell: the menu, and the settings it opens over the
 * page — the profile and the preferences, and where the audience has them,
// turystack:if company
 * the security and the sessions — each fed the app's reads and writes; then
 * what the app manages for the session (`management`, such as its
 * organization), never in the rail's head. It says which section is on
 * screen, so the app reads the sessions only while they are shown.
// turystack:else
 * the security and the sessions — each fed the app's reads and writes. It
 * says which section is on screen, so the app reads the sessions only while
 * they are shown.
// turystack:end
 *
 * ```tsx
 * <ApplicationShell
 *   account={
 *     <UserAccount
 *       audience="__ROLE_APP__"
 *       avatarUpload={avatarUpload}
 *       deletion={deletion}
 *       onEndSession={account.signOut}
 *       onShownSectionChange={setAccountSection}
 *       onUpdateProfile={updateProfile}
 *       outcome={account.outcome}
 *       profile={account.profile}
 *       security={security}
 *     />
 *   }
 *   …
 * />
 * ```
 */
export function UserAccount({
  audience,
  avatarUpload,
  deletion,
  languageSetting,
  // turystack:if company
  management,
  // turystack:end
  // turystack:if notice_preference
  notifications,
  // turystack:end
  onEndSession,
  onShownSectionChange,
  onUpdateProfile,
  outcome,
  profile,
  security,
}: UserAccountProps) {
  const [open, setOpen] = useState(false)
  const [section, setSection] =
    useState<UserAccountSettingsSectionId>('profile')
  // turystack:if notice_preference
  const held = USER_ACCOUNT_SECTIONS.filter(
    (candidate) => candidate !== 'notifications' || notifications !== undefined,
  )
  const sections = security ? held : held.filter(isSectionOfEveryAudience)
  // turystack:else
  const sections = security
    ? USER_ACCOUNT_SECTIONS
    : USER_ACCOUNT_SECTIONS.filter(isSectionOfEveryAudience)
  // turystack:end

  function handleOpenSettings(next: UserAccountSectionId) {
    setSection(next)
    setOpen(true)
    onShownSectionChange?.(next)
  }

  function handleSectionChange(next: UserAccountSettingsSectionId) {
    setSection(next)
    onShownSectionChange?.(next)
  }

  function handleOpenChange(next: boolean) {
    setOpen(next)
    onShownSectionChange?.(next ? section : undefined)
  }

  return (
    <>
      <UserAccountMenu
        onEndSession={onEndSession}
        onOpenSettings={handleOpenSettings}
        profile={profile}
        sections={sections}
      />
      <UserAccountSettings
        // turystack:if company
        management={management}
        // turystack:end
        onOpenChange={handleOpenChange}
        onSectionChange={handleSectionChange}
        open={open}
        section={section}
        sections={{
// turystack:if notice_preference
          notifications,
// turystack:end
          preferences: (
            <UserAccountProfileRead outcome={outcome}>
              {(loadedProfile) => (
                <UserPreferencesCard
                  audience={audience}
                  language={languageSetting}
                  onUpdateProfile={onUpdateProfile}
                  profile={loadedProfile}
                />
              )}
            </UserAccountProfileRead>
          ),
          profile: (
            <UserAccountProfileRead outcome={outcome}>
              {(loadedProfile) => (
                <Flex
                  align="stretch"
                  direction="column"
                  gap="md"
                >
                  <UserDetailsCard
                    audience={audience}
                    avatarUpload={avatarUpload}
                    // turystack:if email_proof
                    emailChange={
                      security
                        ? {
                            onConfirmEmailChange: security.confirmEmailChange,
                            onRequestEmailChange: security.requestEmailChange,
                          }
                        : undefined
                    }
                    // turystack:end
                    onUpdateProfile={onUpdateProfile}
                    // turystack:if phone_proof
                    phoneChange={
                      security
                        ? {
                            onConfirmPhoneChange: security.confirmPhoneChange,
                            onRequestPhoneChange: security.requestPhoneChange,
                          }
                        : undefined
                    }
                    // turystack:end
                    profile={loadedProfile}
                  />
                  {/* turystack:if email_verification && !sign_in_password */}
                  {security ? (
                    <Card>
                      <Card.Content>
                        <UserContactVerification
                          audience={audience}
                          onSendVerificationCode={security.sendVerificationCode}
                          onVerifyContact={security.verifyContact}
                          profile={loadedProfile}
                        />
                      </Card.Content>
                    </Card>
                  ) : null}
                  {/* turystack:end */}
                  {/* turystack:if sign_in_social */}
                  {security ? (
                    <UserSocialIdentitiesCard
                      audience={audience}
                      identities={loadedProfile.user.social_identities}
                      onUnlinkSocialIdentity={security.unlinkSocialIdentity}
                    />
                  ) : null}
                  {/* turystack:end */}
                  {deletion ? (
                    <UserAccountDeletionCard
                      audience={audience}
                      {...deletion}
                    />
                  ) : null}
                </Flex>
              )}
            </UserAccountProfileRead>
          ),
// turystack:if sign_in_password
          security: security ? (
            <UserAccountProfileRead outcome={outcome}>
              {(loadedProfile) => (
                <UserSecurityCard
                  audience={audience}
                  onChangePassword={security.changePassword}
                  // turystack:if email_verification
                  onSendVerificationCode={security.sendVerificationCode}
                  onVerifyContact={security.verifyContact}
                  // turystack:end
                  profile={loadedProfile}
                />
              )}
            </UserAccountProfileRead>
          ) : undefined,
// turystack:end
          sessions: security ? (
            <UserSessionList
              audience={audience}
              onRevokeOtherSessions={security.revokeOtherSessions}
              onRevokeSession={security.revokeSession}
              sessions={security.sessions}
            />
          ) : undefined,
        }}
      />
    </>
  )
}
