import { useState } from 'react'

import { useResendCountdown as useDispatchCountdown } from '@turystack/react-hooks'

import { RESEND_COUNTDOWN_SECONDS } from '@/hooks/use-resend-countdown/use-resend-countdown.constants.js'

/** "0:45": the minutes, then the seconds on two digits. */
function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60

  return `${minutes}:${String(rest).padStart(2, '0')}`
}

function dispatchOf(resendAvailableAt?: string) {
  return {
    resend_available_at:
      resendAvailableAt ??
      new Date(Date.now() + RESEND_COUNTDOWN_SECONDS * 1000).toISOString(),
  }
}

/**
 * The wait before "Resend code" frees up on every screen that takes a code
 * (ux-pattern 01-auth and 08-overlays): it starts full when the code step
 * mounts and starts over on `restart`, called once a resend went out. Both
 * take the `resend_available_at` the API answered with the code, the instant
 * it accepts another request; without it, the wait is the API's own. While
 * `waiting`, the resend control is inert and its label is the countdown
 * itself — `time`, as "0:45". The count itself is the one of
 * `@turystack/react-hooks`; the words are this one's.
 */
export function useResendCountdown(resendAvailableAt?: string) {
  const [dispatch, setDispatch] = useState(() => dispatchOf(resendAvailableAt))
  const { seconds } = useDispatchCountdown(dispatch)

  function restart(nextAvailableAt?: string) {
    setDispatch(dispatchOf(nextAvailableAt))
  }

  return {
    restart,
    secondsLeft: seconds,
    time: formatCountdown(seconds),
    waiting: seconds > 0,
  }
}
