// turystack:file-if sign_in_password || sign_in_code || contact_code
import { useState } from 'react'

import { useTimeout } from '@turystack/react-hooks'
import { isCodeExpired } from '@turystack/react-i18n'

import { useResendCountdown } from '__SCOPE__/web-ui'

import type { SentCode } from '@/hooks/use-sent-code/use-sent-code.types'
import { retryInstantOf } from '@/support/retry-instant/retry-instant'

/**
 * The code a step is waiting for: `expired` from the instant it stops being
 * accepted, and the wait before another may go (`waiting`, with `time` as
 * "0:45"). `restart` takes the one sent again; `hold(error)` keeps the code
 * in force and only lengthens the wait, when a refused resend names one.
 */
export function useSentCode(initial?: SentCode) {
  const [code, setCode] = useState(initial)
  const [, setTick] = useState(0)
  const {
    restart: startCountdown,
    time,
    waiting,
  } = useResendCountdown(
    initial?.resend_available_at,
  )
  const expired = code !== undefined && isCodeExpired(code, Date.now())
  const remaining =
    code === undefined || expired
      ? null
      : Date.parse(code.expires_at) - Date.now()

  // One render at the instant the code lapses, never a tick a second.
  useTimeout(() => setTick((tick) => tick + 1), remaining)

  function restart(sent: SentCode) {
    setCode(sent)
    startCountdown(sent.resend_available_at)
  }

  function hold(error: unknown) {
    const instant = retryInstantOf(error)

    if (instant !== undefined) {
      startCountdown(instant)
    }
  }

  return {
    expired,
    hold,
    restart,
    time,
    waiting,
  }
}
