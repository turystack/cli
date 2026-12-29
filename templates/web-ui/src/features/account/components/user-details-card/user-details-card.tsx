// turystack:if email_proof && !phone_proof
// turystack:if company
import { Building2Icon, MailIcon, ShieldIcon } from '@turystack/react-icons'
// turystack:else
import { MailIcon, ShieldIcon } from '@turystack/react-icons'
// turystack:end
// turystack:else
import {
  // turystack:if company
  Building2Icon,
  // turystack:end
  // turystack:if email_proof
  MailIcon,
  // turystack:end
  PhoneIcon,
  ShieldIcon,
} from '@turystack/react-icons'
// turystack:end
import { Card, Flex, Separator } from '@turystack/react-ui'
import { Fragment } from 'react'
import { useTranslations } from 'use-intl'

import type {
  UserDetailsCardProps,
  UserDetailsReadOnlyRowProps,
} from '@/features/account/components/user-details-card/user-details-card.types.js'
// turystack:if email && !email_proof || phone && !phone_proof
import { UserContactSetting } from '@/features/account/components/user-contact-setting/user-contact-setting.js'
// turystack:end
// turystack:if email_proof
import { UserEmailSetting } from '@/features/account/components/user-email-setting/user-email-setting.js'
// turystack:end
import { UserAvatarSetting } from '@/features/account/components/user-avatar-setting/user-avatar-setting.js'
import { UserNameSetting } from '@/features/account/components/user-name-setting/user-name-setting.js'
// turystack:if phone_proof
import { UserPhoneSetting } from '@/features/account/components/user-phone-setting/user-phone-setting.js'
// turystack:end
// turystack:if !localized_content
import { useRoleText } from '@/hooks/use-role-text/use-role-text.js'
// turystack:end
import { ApplicationSettingRow } from '@/ui/application-setting-row/application-setting-row.js'

function UserDetailsReadOnlyRow({
  icon,
  label,
  value,
}: UserDetailsReadOnlyRowProps) {
  return (
    <ApplicationSettingRow
      description={value}
      icon={icon}
      label={label}
    />
  )
}

/**
 * Who the person is here, their photo first, one row per fact (owner decisions 2026-11-29 and
 * 2026-12-01): the mark, the name over what it holds now, and — on a row the
 * person changes here — a "Change" on the right that opens the dialog of that
// turystack:if phone_proof
 * one field: the name; a contact proved by a code, where the audience has
// turystack:else
 * one field: the name; the e-mail, proved by a code, where the audience has
// turystack:end
// turystack:if company
 * the change. What the organization decides reads with no action at all.
// turystack:else
 * the change. What the team decides reads with no action at all.
// turystack:end
 */
export function UserDetailsCard({
  audience,
  avatarUpload,
  // turystack:if email_proof
  emailChange,
  // turystack:end
  onUpdateProfile,
  // turystack:if phone_proof
  phoneChange,
  // turystack:end
  profile,
}: UserDetailsCardProps) {
  const t = useTranslations('iam.profile.details')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end
  const readOnly: UserDetailsReadOnlyRowProps[] = [
    // turystack:if company
    ...(profile.organization
      ? [
          {
            icon: <Building2Icon size={16} />,
            label: t('organization'),
            value: profile.organization.name,
          },
        ]
      : []),
    // turystack:end
    ...(profile.role
      ? [
          {
            icon: <ShieldIcon size={16} />,
            label: t('role'),
            // turystack:if localized_content
            value: profile.role.name,
            // turystack:else
            value: nameOf(profile.role),
            // turystack:end
          },
        ]
      : []),
  ]

  return (
    <Card>
      <Card.Content>
        <Flex
          align="stretch"
          direction="column"
          gap="md"
        >
          <UserAvatarSetting
            audience={audience}
            onUpdateProfile={onUpdateProfile}
            upload={avatarUpload}
            user={profile.user}
          />
          <Separator />
          <UserNameSetting
            audience={audience}
            onUpdateProfile={onUpdateProfile}
            profileName={profile.user.name}
          />
          {/* turystack:if email_proof */}
          <Separator />
          {emailChange ? (
            <UserEmailSetting
              audience={audience}
              email={profile.user.email}
              onConfirmEmailChange={emailChange.onConfirmEmailChange}
              onRequestEmailChange={emailChange.onRequestEmailChange}
            />
          ) : (
            <UserDetailsReadOnlyRow
              icon={<MailIcon size={16} />}
              label={t('email')}
              // turystack:if email_required
              value={profile.user.email}
              // turystack:else
              value={profile.user.email ?? t('empty')}
              // turystack:end
            />
          )}
          {/* turystack:end */}
          {/* turystack:if email && !email_proof */}
          <Separator />
          <UserContactSetting
            audience={audience}
            contact={profile.user.email}
            onUpdateProfile={onUpdateProfile}
          />
          {/* turystack:end */}
          {/* turystack:if phone_proof */}
          <Separator />
          {phoneChange ? (
            <UserPhoneSetting
              audience={audience}
              onConfirmPhoneChange={phoneChange.onConfirmPhoneChange}
              onRequestPhoneChange={phoneChange.onRequestPhoneChange}
              phone={profile.user.phone}
            />
          ) : (
            <UserDetailsReadOnlyRow
              icon={<PhoneIcon size={16} />}
              label={t('phone')}
              // turystack:if phone_required
              value={profile.user.phone ?? ''}
              // turystack:else
              value={profile.user.phone ?? t('empty')}
              // turystack:end
            />
          )}
          {/* turystack:end */}
          {/* turystack:if phone && !phone_proof */}
          <Separator />
          <UserContactSetting
            audience={audience}
            contact={profile.user.phone}
            onUpdateProfile={onUpdateProfile}
          />
          {/* turystack:end */}
          {readOnly.map((row) => (
            <Fragment key={row.label}>
              <Separator />
              <UserDetailsReadOnlyRow
                icon={row.icon}
                label={row.label}
                value={row.value}
              />
            </Fragment>
          ))}
        </Flex>
      </Card.Content>
    </Card>
  )
}
