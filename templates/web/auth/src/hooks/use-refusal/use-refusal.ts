import { useState } from 'react'
import { useTranslations } from 'use-intl'

import {
  type ResendCountdownDispatch,
  useResendCountdown,
} from '@turystack/react-hooks'
import {
  apiExceptionOf,
  useErrorText,
  waitValuesOf,
} from '@turystack/react-i18n'

import type { SignInOrigin } from '@/hooks/use-refusal/use-refusal.types'
import { useSubmitFailure } from '@/hooks/use-submit-failure/use-submit-failure'
import { retryInstantOf } from '@/support/retry-instant/retry-instant'
import { signInUrlOf } from '@/support/sign-in-url/sign-in-url'

const SIGN_IN_ENDED = 'oauth.invalid_grant'
const NO_ACCESS = 'access.forbidden'

/**
 * What a step of the sign-in says about its last failure, for `RefusalAlert`
 * and the submit. `fail(error)` shows a refusal in its words and, when it
 * asked to wait (a 429), holds the submit: `reason` says the wait for the
 * button's `disabledReason`, and goes when it is over. `show(error)` says it
 * and holds nothing: the refusal of an action beside the submit, such as a
 * resend. An account the application does not serve is said so, and `denied`
 * is true for the way out of it. A sign-in that ran out of time cannot be tried again, so
 * `onSignInAgain` leaves for the application that asked, which opens a new
 * one.
 */
export function useRefusal({ clientId, loginHint }: SignInOrigin) {
  const t = useTranslations('iam.signIn')
  const tOutcome = useTranslations('outcome')
  const errorText = useErrorText()
  const [message, setMessage] = useState<string>()
  const [waitText, setWaitText] = useState<string>()
  const [ended, setEnded] = useState(false)
  const [denied, setDenied] = useState(false)
  const [wait, setWait] = useState<ResendCountdownDispatch | null>(null)
  const { seconds } = useResendCountdown(wait)
  const report = useSubmitFailure(setMessage)

  function show(error: unknown) {
    const code = apiExceptionOf(error)?.code

    setWaitText(undefined)
    setEnded(code === SIGN_IN_ENDED)

    if (code === NO_ACCESS) {
      setDenied(true)
      setMessage(t('noAccess'))

      return
    }

    setDenied(false)
    report(error)
  }

  function fail(error: unknown) {
    const instant = retryInstantOf(error)

    show(error)
    setWaitText(errorText.retryAfterOf(error))

    if (instant !== undefined) {
      setWait({
        resend_available_at: instant,
      })
    }
  }

  function say(text: string) {
    setDenied(false)
    setEnded(false)
    setMessage(text)
  }

  function clear() {
    setDenied(false)
    setEnded(false)
    setMessage(undefined)
  }

  function handleSignInAgain() {
    window.location.assign(signInUrlOf(clientId, loginHint))
  }

  // The sentence is said once: a count inside the alert would be read out every second.
  const held = seconds > 0 && waitText !== undefined

  return {
    clear,
    denied,
    fail,
    message: message && held ? `${message} ${waitText}` : message,
    onSignInAgain: ended ? handleSignInAgain : undefined,
    reason:
      seconds > 0 ? tOutcome('retry_after', waitValuesOf(seconds)) : undefined,
    say,
    show,
  }
}
