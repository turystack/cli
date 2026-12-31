// turystack:file-if sign_in_social
// turystack:if sign_in_apple
import { type ReactNode, useEffect, useState } from 'react'
// turystack:else
import { type ReactNode, useState } from 'react'
// turystack:end
import { useTranslations } from 'use-intl'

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
// turystack:if sign_in_apple && phone_required
import { apiExceptionOf } from '@turystack/react-i18n'
// turystack:end
import {
  Button,
  Flex,
// turystack:if sign_in_apple && phone_required
  Modal,
// turystack:end
// turystack:if sign_in_password || sign_in_code
  Separator,
// turystack:else
  Typography,
// turystack:end
} from '@turystack/react-ui'

// turystack:if sign_in_apple && phone_required
import { UserPhoneForm } from '@/features/phone/components/user-phone-form/user-phone-form'
import type { UserPhone } from '@/features/phone/components/user-phone-form/user-phone-form.types'
// turystack:end
import type {
  SocialProviderButtonProps,
  SocialSignInButtonsProps,
} from '@/features/social-sign-in/components/social-sign-in-buttons/social-sign-in-buttons.types'
// turystack:if sign_in_apple
import { useSocialAnswer } from '@/features/social-sign-in/hooks/use-social-answer/use-social-answer'
// turystack:end
import {
  type OfferedProviderSetting,
  offeredProviders,
} from '@/features/social-sign-in/support/social-provider/social-provider'
// turystack:if sign_in_apple
import { useRefusal } from '@/hooks/use-refusal/use-refusal'
import { invitationHint } from '@/support/invitation-hint/invitation-hint'
import {
  loadAppleScript,
  requestAppleCredential,
  SocialCredentialError,
// turystack:if sign_in_redirect
  startSocialRedirect,
// turystack:end
} from '@/support/social-credential/social-credential'
import { RefusalAlert } from '@/ui/refusal-alert/refusal-alert'
// turystack:else
import { startSocialRedirect } from '@/support/social-credential/social-credential'
// turystack:end

// turystack:if sign_in_apple && phone_required
const PHONE_REQUIRED = 'iam.phone_required'

// turystack:end
const PROVIDER_ICONS = {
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
} satisfies Record<OfferedProviderSetting['provider'], ReactNode>

function SocialProviderButton({
  onSelect,
  pending,
// turystack:if sign_in_apple
  reason,
// turystack:end
  setting,
}: SocialProviderButtonProps) {
  const t = useTranslations('iam.social')

  function handleClick() {
    onSelect(setting)
  }

  return (
    <Button
      block
      disabled={pending !== undefined && pending !== setting.provider}
// turystack:if sign_in_apple
      disabledReason={reason}
// turystack:end
      leftSection={PROVIDER_ICONS[setting.provider]}
      loading={pending === setting.provider}
      onClick={handleClick}
      variant="outline"
    >
      {t(setting.provider)}
    </Button>
  )
}

export function SocialSignInButtons({
  clientId,
  invitationToken,
// turystack:if company && open_sign_up && sign_in_apple
  onAccountExisted,
// turystack:end
// turystack:if sign_in_apple
  onSignedIn,
// turystack:end
// turystack:if company && open_sign_up
  signUp = false,
// turystack:end
  transactionId,
}: SocialSignInButtonsProps) {
// turystack:if sign_in_apple || !sign_in_password && !sign_in_code
  const t = useTranslations('iam.social')
// turystack:end
// turystack:if sign_in_apple && phone_required
  const tPhone = useTranslations('iam.phone')
// turystack:end
  const providers = offeredProviders()
  const [pending, setPending] =
    useState<OfferedProviderSetting['provider']>()
// turystack:if sign_in_apple && phone_required
  const [appleCredential, setAppleCredential] = useState<string>()
// turystack:end
// turystack:if sign_in_apple
// turystack:if company && open_sign_up
  const answer = useSocialAnswer(onSignedIn, onAccountExisted)
// turystack:else
  const answer = useSocialAnswer(onSignedIn)
// turystack:end
  const refusal = useRefusal({
    clientId,
    loginHint: invitationToken && invitationHint(invitationToken),
  })
  const offersApple = providers.some((setting) => setting.provider === 'apple')

  useEffect(() => {
    if (offersApple) {
      loadAppleScript().catch(() => undefined)
    }
  }, [
    offersApple,
  ])

// turystack:if phone_required
  async function handlePhone(phone: UserPhone) {
    if (appleCredential !== undefined) {
      await answer({
        clientId,
        id_token: appleCredential,
        ...phone,
        invitationToken,
        provider: 'apple',
        transactionId,
      })
    }
  }

  function handleOpenChange(open: boolean) {
    if (!open) {
      setAppleCredential(undefined)
    }
  }

// turystack:end
  async function handleSignIn(setting: OfferedProviderSetting) {
    refusal.clear()
    setPending(setting.provider)

// turystack:if sign_in_redirect
    if (setting.provider !== 'apple') {
      startSocialRedirect(
        {
          ...setting,
          provider: setting.provider,
        },
        {
          clientId,
          invitationToken,
// turystack:if company && open_sign_up
          signUp,
// turystack:end
          transactionId,
        },
      )

      return
    }

// turystack:end
// turystack:if phone_required
    let credential: string | undefined

// turystack:end
    try {
// turystack:if phone_required
      credential = await requestAppleCredential(setting)
// turystack:else
      const credential = await requestAppleCredential(setting)

// turystack:end
      await answer({
        clientId,
        id_token: credential,
        invitationToken,
        provider: 'apple',
// turystack:if company && open_sign_up
        signUp,
// turystack:end
        transactionId,
      })
    } catch (error) {
      if (error instanceof SocialCredentialError) {
        if (error.reason !== 'cancelled') {
          refusal.say(t(error.reason))
        }
// turystack:if phone_required
      } else if (apiExceptionOf(error)?.code === PHONE_REQUIRED) {
        setAppleCredential(credential)
// turystack:end
      } else {
        refusal.fail(error)
      }
    } finally {
      setPending(undefined)
    }
  }
// turystack:else

  function handleSignIn(setting: OfferedProviderSetting) {
    setPending(setting.provider)
    startSocialRedirect(setting, {
      clientId,
      invitationToken,
// turystack:if company && open_sign_up
      signUp,
// turystack:end
      transactionId,
    })
  }
// turystack:end

  if (providers.length === 0) {
// turystack:if sign_in_password || sign_in_code
    return null
// turystack:else
    return <Typography variant="muted">{t('none')}</Typography>
// turystack:end
  }

  return (
    <Flex align="stretch" direction="column" gap="sm">
{/* turystack:if sign_in_apple */}
      <RefusalAlert
        message={refusal.message}
        onSignInAgain={refusal.onSignInAgain}
      />
{/* turystack:end */}
      {providers.map((setting) => (
        <SocialProviderButton
          key={setting.provider}
          onSelect={handleSignIn}
          pending={pending}
// turystack:if sign_in_apple
          reason={refusal.reason}
// turystack:end
          setting={setting}
        />
      ))}
{/* turystack:if sign_in_password || sign_in_code && account_form */}
      <Separator />
{/* turystack:end */}
{/* turystack:if !sign_in_password && sign_in_code && !account_form */}
      {invitationToken === undefined ? <Separator /> : null}
{/* turystack:end */}
{/* turystack:if sign_in_apple && phone_required */}
      <Modal onChange={handleOpenChange} open={appleCredential !== undefined}>
        <Modal.Header closable>
          <Modal.Header.Title>{tPhone('title')}</Modal.Header.Title>
          <Modal.Header.Description>
            {tPhone('description')}
          </Modal.Header.Description>
        </Modal.Header>
        <Modal.Body>
          <UserPhoneForm
            clientId={clientId}
            onSubmit={handlePhone}
            // turystack:if sign_up_phone_code
            transactionId={transactionId}
            // turystack:end
          />
        </Modal.Body>
      </Modal>
{/* turystack:end */}
    </Flex>
  )
}
