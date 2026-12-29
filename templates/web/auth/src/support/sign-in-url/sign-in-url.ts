import { getClient } from '__SCOPE__/oauth-clients'
import { siteConfig } from '__SCOPE__/web-ui/client'

const DEFAULT_CLIENT = '__PRODUCT_APP__'

// The origin of the site a `client_id` names; none for an unknown client or a native app.
export function siteOriginOf(clientId: string): string | undefined {
  const { origins } = siteConfig()
  const known =
    getClient(clientId) !== undefined && Object.hasOwn(origins, clientId)
  const site = known ? origins[clientId] : undefined

  return site === undefined ? undefined : new URL(site).origin
}

// Whether the address names a sign-in this app can finish: its answer goes back to a site of this project.
export function isSignInPending(search: {
  client_id: string
  transaction_id: string
}): boolean {
  return (
    search.transaction_id !== '' && siteOriginOf(search.client_id) !== undefined
  )
}

/**
 * Where an application starts a sign-in, at its origin in the stage's
 * `/config.json`. The `client_id` of the address only chooses among the
 * sites this project registers: an unknown one, or a native app, opens the
 * __PRODUCT_APP__, and no address comes from what the page received. With a
 * `login_hint`, the application's callback — the one address it keeps for
 * signing in; any other may redirect on load and drop the query. Without
 * one, its root, which sends a visitor with no session to sign in.
 */
export function signInUrlOf(clientId: string, loginHint?: string): string {
  const site = siteOriginOf(clientId)
  const client = site === undefined ? DEFAULT_CLIENT : clientId
  const origin = site ?? siteConfig().origins[DEFAULT_CLIENT]

  if (loginHint === undefined) {
    return new URL('/', origin).toString()
  }

  const url = new URL(getClient(client)?.callbackPath ?? '/', origin)

  url.searchParams.set('login_hint', loginHint)

  return url.toString()
}
