import { useCallback } from 'react'

import { followNextAction, type NextActionOutcome } from '@turystack/react-i18n'

import { siteOriginOf } from '@/support/sign-in-url/sign-in-url'

/**
 * A next step the sign-in did not follow: a `redirect` to an origin it does
 * not list (`refused`), or a step a sign-in never answers. Nothing on the
 * form could fix it, so `useSubmitFailure` reports it and says so in a toast.
 */
export class NextActionNotFollowedError extends Error {
  readonly outcome: NextActionOutcome

  constructor(outcome: NextActionOutcome) {
    super(
      `[sign-in] the next step the API answered was not followed: ${outcome}`,
    )
    this.name = 'NextActionNotFollowedError'
    this.outcome = outcome
  }
}

/** Where a completed sign-in may send the browser: this app, and the site of the client that asked. */
export function nextActionOrigins(
  clientId: string,
  appOrigin: string = window.location.origin,
): string[] {
  const site = siteOriginOf(clientId)

  return site === undefined
    ? [
        appOrigin,
      ]
    : [
        appOrigin,
        site,
      ]
}

/**
 * Runs the step that completes the authorization and follows the next step
 * it answers (`next_action`) with `followNextAction`: a `redirect` goes to
 * `go` only when it is a path of this app or names the site of `clientId`,
 * the client that asked for the sign-in.
 *
 * @example
 * const completeSignIn = useCompleteSignIn()
 * await completeSignIn(clientId, () => signIn.mutateAsync({ body }), onSignedIn)
 */
export function useCompleteSignIn() {
  return useCallback(async function completeSignIn(
    clientId: string,
    submit: () => Promise<unknown>,
    go: (url: string) => void,
  ): Promise<void> {
    const response = await submit()
    const outcome = followNextAction(response, {
      navigate: go,
      open: go,
      origins: nextActionOrigins(clientId),
    })
    const followed = outcome === 'navigated' || outcome === 'opened'

    if (!followed) {
      throw new NextActionNotFollowedError(outcome)
    }
  }, [])
}
