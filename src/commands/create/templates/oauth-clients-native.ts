// turystack-proof:pattern-data — this file emits a package's source as text.

export const CLIENT_TYPES = 'src/clients.types.ts'
export const CLIENT_LIST = 'src/oauth-clients.ts'
export const CLIENT_LIST_TEST = 'src/oauth-clients.test.ts'

const CONFIG_TYPE = 'export type OAuthClientConfig = {'
const LIST_FUNCTION = 'export function oauthClients('
const LIST_SUITE = "describe('oauthClients', () => {"

/** What `withNativeClients` edits, by file: each is looked for before anything is written. */
export const NATIVE_ANCHORS: Readonly<Record<string, string>> = {
  [CLIENT_LIST]: LIST_FUNCTION,
  [CLIENT_LIST_TEST]: LIST_SUITE,
  [CLIENT_TYPES]: CONFIG_TYPE,
}

const REGISTERED_CLIENT = `/** A client in the shape \`OAuthModule\` expects: only a site has an address to come back to. */
export type RegisteredClient =
  | {
      id: string
      platform: 'native'
      scopes: string[]
    }
  | {
      id: string
      redirectUris: string[]
      scopes: string[]
    }
`

function renderNativeTypes(company: boolean): string {
  const actsFor = company
    ? 'organizationKind: OrganizationKind'
    : 'roleAudience: RoleAudience'

  return `/**
 * An app of iOS or Android: it signs in on its own screens and is answered
 * with the tokens, so it has no callback. Like a site, it keeps no secret.
 */
export type NativeClientConfig = {
  callbackPath?: undefined
  ${actsFor}
  platform: 'native'
  scopes: string[]
  signInLayout?: undefined
}

export type OAuthClientConfig = NativeClientConfig | WebClientConfig

${REGISTERED_CLIENT}`
}

const LIST_WITH_APPS = `export function oauthClients(
  origins: Record<string, string | undefined>,
): RegisteredClient[] {
  return Object.entries<OAuthClientConfig>(CLIENTS).flatMap(
    ([id, config]): RegisteredClient[] => {
      const { scopes } = config

      if (config.platform === 'native') {
        return [
          {
            id,
            platform: config.platform,
            scopes,
          },
        ]
      }

      const origin = origins[id]
      const redirectUri = origin ? clientRedirectUri(id, origin) : null

      return redirectUri
        ? [
            {
              id,
              redirectUris: [
                redirectUri,
              ],
              scopes,
            },
          ]
        : []
    },
  )
}
`

function renderNativeCase(client: string): string {
  return `
  it('registers an app without an origin and without an address to come back to', () => {
    expect(oauthClients({})).toContainEqual({
      id: '${client}',
      platform: 'native',
      scopes: [],
    })
    expect(clientRedirectUri('${client}', 'https://app.acme.test')).toBeNull()
  })
`
}

export function registersNative(types: string): boolean {
  return types.includes('NativeClientConfig')
}

/** The three files of `packages/oauth-clients` a repository's first native app changes. */
export function withNativeClients(
  sources: Readonly<Record<string, string>>,
  client: string,
): Record<string, string> {
  const types = sources[CLIENT_TYPES] as string

  if (registersNative(types)) {
    return {}
  }

  const list = sources[CLIENT_LIST] as string
  const test = sources[CLIENT_LIST_TEST] as string

  return {
    [CLIENT_LIST]: `import type { OAuthClientConfig, RegisteredClient } from '@/clients.types.js'\n${list.slice(0, list.indexOf(LIST_FUNCTION))}${LIST_WITH_APPS}`,
    [CLIENT_LIST_TEST]: test.replace(
      LIST_SUITE,
      () => `${LIST_SUITE}${renderNativeCase(client)}`,
    ),
    [CLIENT_TYPES]: `${types
      .replace(
        CONFIG_TYPE,
        '/** A site: the authorization server sends the browser back to its callback. */\nexport type WebClientConfig = {',
      )
      .replace(
        /(export type WebClientConfig = \{[^}]*?)(\n {2}scopes: string\[\])/u,
        "$1\n  platform?: 'web'$2",
      )
      .trimEnd()}\n\n${renderNativeTypes(types.includes('OrganizationKind'))}`,
  }
}
