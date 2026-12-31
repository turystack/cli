// turystack:file-if sign_in_social && sign_in_redirect
import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'use-intl'

// turystack:if phone_required
import { apiExceptionOf } from '@turystack/react-i18n'
// turystack:end
import { Button, Flex, Loader } from '@turystack/react-ui'

// turystack:if company && open_sign_up
import { opensSignUp } from '__SCOPE__/oauth-clients'
// turystack:end
import {
  type PendingSignIn,
  readSocialRedirect,
  // turystack:if phone_required || company && open_sign_up
  type SocialRedirectAnswer,
  // turystack:end
} from '@/support/social-credential/social-credential'

// turystack:if phone_required
import { UserPhoneForm } from '@/features/phone/components/user-phone-form/user-phone-form'
import type { UserPhone } from '@/features/phone/components/user-phone-form/user-phone-form.types'
// turystack:end
import type { SocialSignInCallbackProps } from '@/features/social-sign-in/components/social-sign-in-callback/social-sign-in-callback.types'
import { useSocialAnswer } from '@/features/social-sign-in/hooks/use-social-answer/use-social-answer'
import { useRefusal } from '@/hooks/use-refusal/use-refusal'
import { invitationHint } from '@/support/invitation-hint/invitation-hint'
// turystack:if company && open_sign_up
import { AccountExisted } from '@/ui/account-existed/account-existed'
// turystack:end
// turystack:if phone_required
import { AuthHeading } from '@/ui/auth-heading/auth-heading'
// turystack:end
import { RefusalAlert } from '@/ui/refusal-alert/refusal-alert'

// turystack:if phone_required
const PHONE_REQUIRED = 'iam.phone_required'

// turystack:end
// turystack:if phone_required || company && open_sign_up
type SocialCredentialAnswer = Extract<
  SocialRedirectAnswer,
  {
    outcome: 'credential'
  }
>

// turystack:end
export function SocialSignInCallback({
  onReturn,
  onSignedIn,
}: SocialSignInCallbackProps) {
  const t = useTranslations('iam.social')
  // turystack:if phone_required
  const tPhone = useTranslations('iam.phone')
  // turystack:end
// turystack:if company && open_sign_up
  const [accountUrl, setAccountUrl] = useState<string>()
  const [answered, setAnswered] = useState<SocialCredentialAnswer>()
  const [signingUp, setSigningUp] = useState(false)
  const answerSocial = useSocialAnswer(onSignedIn, setAccountUrl)
// turystack:else
  const answerSocial = useSocialAnswer(onSignedIn)
// turystack:end
  const [stopped, setStopped] = useState(false)
  const [signIn, setSignIn] = useState<PendingSignIn>()
  // turystack:if phone_required
  const [unfinished, setUnfinished] = useState<SocialCredentialAnswer>()
  // turystack:end
  const refusal = useRefusal({
    clientId: signIn?.clientId ?? '',
    loginHint: signIn?.invitationToken && invitationHint(signIn.invitationToken),
  })
  const read = useRef(false)

  useEffect(() => {
    if (read.current) {
      return
    }

    read.current = true

    const answer = readSocialRedirect(window.location)

    if (answer.outcome === 'cancelled') {
      onReturn(answer.signIn)

      return
    }

    setSignIn(answer.signIn)

    if (answer.outcome === 'failed') {
      refusal.say(t('failed'))
      setStopped(true)

      return
    }

// turystack:if company && open_sign_up
    setAnswered(answer)
// turystack:end
    answerSocial({
      clientId: answer.signIn.clientId,
      id_token: answer.credential,
      invitationToken: answer.signIn.invitationToken,
      provider: answer.provider,
// turystack:if company && open_sign_up
      signUp: answer.signIn.signUp,
// turystack:end
      transactionId: answer.signIn.transactionId,
    }).catch((error: unknown) => {
      // turystack:if phone_required
      if (apiExceptionOf(error)?.code === PHONE_REQUIRED) {
        setUnfinished(answer)

        return
      }

      // turystack:end
      refusal.fail(error)
      setStopped(true)
    })
  }, [
    answerSocial,
    onReturn,
    refusal,
    t,
  ])

  function handleBack() {
    onReturn(signIn)
  }
// turystack:if company && open_sign_up

  // The provider's credential is still good: the same one opens the account.
  async function handleSignUp() {
    if (answered === undefined) {
      return
    }

    setSigningUp(true)

    try {
      await answerSocial({
        clientId: answered.signIn.clientId,
        id_token: answered.credential,
        provider: answered.provider,
        signUp: true,
        transactionId: answered.signIn.transactionId,
      })
    } catch (error) {
      refusal.fail(error)
    } finally {
      setSigningUp(false)
    }
  }

  if (accountUrl !== undefined) {
    return <AccountExisted onContinue={() => onSignedIn(accountUrl)} />
  }
// turystack:end

  // turystack:if phone_required
  async function handlePhone(phone: UserPhone) {
    if (unfinished !== undefined) {
      await answerSocial({
        clientId: unfinished.signIn.clientId,
        id_token: unfinished.credential,
        ...phone,
        invitationToken: unfinished.signIn.invitationToken,
        provider: unfinished.provider,
        transactionId: unfinished.signIn.transactionId,
      })
    }
  }

  if (unfinished !== undefined) {
    return (
      <Flex align="stretch" direction="column" gap="md">
        <AuthHeading
          description={tPhone('description')}
          title={tPhone('title')}
        />
        <UserPhoneForm
          clientId={unfinished.signIn.clientId}
          onBack={handleBack}
          onSubmit={handlePhone}
          // turystack:if sign_up_phone_code
          transactionId={unfinished.signIn.transactionId}
          // turystack:end
        />
      </Flex>
    )
  }

  // turystack:end
// turystack:if company && open_sign_up
  const signUpOpen = opensSignUp(signIn?.clientId ?? '')

  if (!stopped || signingUp) {
// turystack:else
  if (!stopped) {
// turystack:end
    return (
      <Flex align="center" direction="column" gap="md">
        <Loader label={t('returning')} />
      </Flex>
    )
  }

  return (
    <Flex align="stretch" direction="column" gap="md">
      <RefusalAlert
        message={refusal.message}
        onSignInAgain={refusal.onSignInAgain}
// turystack:if company && open_sign_up
        onSignUp={refusal.denied && signUpOpen ? handleSignUp : undefined}
// turystack:end
      />
      <Button block onClick={handleBack} variant="outline">
        {t('back')}
      </Button>
    </Flex>
  )
}
