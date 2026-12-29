// turystack:file-if sign_in_social
import { useDisclosure } from '@turystack/react-hooks'
import { isUnexpected, useErrorText } from '@turystack/react-i18n'
import {
  // turystack:if sign_in_apple
  AppleIcon,
  // turystack:end
  // turystack:if sign_in_facebook
  FacebookColorIcon,
  // turystack:end
  // turystack:if sign_in_google
  GoogleColorIcon,
  // turystack:end
  // turystack:if sign_in_microsoft
  MicrosoftColorIcon,
  // turystack:end
} from '@turystack/react-icons'
import {
  Button,
  Card,
  Confirm,
  DateText,
  Flex,
  Separator,
  toast,
} from '@turystack/react-ui'
import { Fragment, type ReactNode, useState } from 'react'
import { useTranslations } from 'use-intl'

import { USER_SOCIAL_PROVIDER_NAMES } from '@/features/account/components/user-social-identities-card/user-social-identities-card.constants.js'
import type {
  UserSocialIdentitiesCardProps,
  UserSocialIdentityRowProps,
} from '@/features/account/components/user-social-identities-card/user-social-identities-card.types.js'
import { usePermissionReason } from '@/hooks/use-permission-reason/use-permission-reason.js'
import type { UserSocialIdentity, UserSocialProvider } from '@/register.js'
import { reportError } from '@/support/report-error/report-error.js'
import { ApplicationSettingRow } from '@/ui/application-setting-row/application-setting-row.js'

const PROVIDER_ICONS: Record<UserSocialProvider, ReactNode> = {
  // turystack:if sign_in_apple
  apple: <AppleIcon size={16} />,
  // turystack:end
  // turystack:if sign_in_facebook
  facebook: <FacebookColorIcon size={16} />,
  // turystack:end
  // turystack:if sign_in_google
  google: <GoogleColorIcon size={16} />,
  // turystack:end
  // turystack:if sign_in_microsoft
  microsoft: <MicrosoftColorIcon size={16} />,
  // turystack:end
}

/** One linked account; the only way in stays linked, inert, with the reason. */
function UserSocialIdentityRow({
  audience,
  identity,
  onUnlink,
}: UserSocialIdentityRowProps) {
  const t = useTranslations('iam.profile.socialIdentities')
  const errorText = useErrorText()
  const unlink = usePermissionReason([
    `${audience}:profile.unlink_social_identity`,
  ])
  const provider = USER_SOCIAL_PROVIDER_NAMES[identity.provider]

  function handleUnlink() {
    onUnlink(identity)
  }

  return (
    <ApplicationSettingRow
      action={
        <Button
          ariaLabel={t('unlinkOf', {
            provider,
          })}
          disabledReason={
            unlink.reason ?? errorText.reasonOf(identity.can.unlink)
          }
          loading={unlink.loading}
          onClick={handleUnlink}
          size="sm"
          variant="outline"
        >
          {t('unlink')}
        </Button>
      }
      description={
        <>
          {identity.provider_email === null
            ? null
            : `${identity.provider_email} · `}
          {t('linked')}{' '}
          <DateText
            inheritColor
            size="inherit"
            value={identity.created_at}
            variant="timestamp"
          />
        </>
      }
      icon={PROVIDER_ICONS[identity.provider]}
      label={provider}
    />
  )
}

/**
 * The provider accounts the person signs in with, one row each, and the way
 * to unlink one. Who has none sees no card: there is nothing to do here.
 */
export function UserSocialIdentitiesCard({
  audience,
  identities,
  onUnlinkSocialIdentity,
}: UserSocialIdentitiesCardProps) {
  const t = useTranslations('iam.profile.socialIdentities')
  const errorText = useErrorText()
  const confirmation = useDisclosure()
  // Kept while the confirmation closes, so its title never goes blank.
  const [unlinking, setUnlinking] = useState<UserSocialIdentity>()

  if (identities.length === 0) {
    return null
  }

  const provider =
    unlinking === undefined
      ? ''
      : USER_SOCIAL_PROVIDER_NAMES[unlinking.provider]

  function handleUnlink(identity: UserSocialIdentity) {
    setUnlinking(identity)
    confirmation.on()
  }

  async function handleConfirmUnlink() {
    if (unlinking === undefined) {
      return
    }

    try {
      await onUnlinkSocialIdentity(unlinking.user_social_identity_id)
    } catch (error) {
      const unexpected = isUnexpected(error)

      if (unexpected) {
        reportError(error)
      }

      throw new Error(errorText(error))
    }

    toast.success(
      t('unlinked', {
        provider,
      }),
    )
  }

  return (
    <>
      <Card>
        <Card.Header>
          <Card.Title headingLevel={3}>{t('title')}</Card.Title>
        </Card.Header>
        <Card.Content>
          <Flex
            align="stretch"
            direction="column"
            gap="md"
          >
            {identities.map((identity, index) => (
              <Fragment key={identity.user_social_identity_id}>
                {index === 0 ? null : <Separator />}
                <UserSocialIdentityRow
                  audience={audience}
                  identity={identity}
                  onUnlink={handleUnlink}
                />
              </Fragment>
            ))}
          </Flex>
        </Card.Content>
      </Card>
      <Confirm
        confirmProps={{
          variant: 'destructive',
        }}
        confirmText={t('unlink')}
        description={t('unlinkDescription')}
        onClose={confirmation.off}
        onConfirm={handleConfirmUnlink}
        open={confirmation.value}
        title={t('unlinkTitle', {
          provider,
        })}
      />
    </>
  )
}
