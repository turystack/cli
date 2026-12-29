import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

export const REGISTRY = 'packages/oauth-clients/src/clients.constants.ts'

const EMPTY = 'export const CLIENTS: Record<string, OAuthClientConfig> = {}'

/**
 * How the auth application frames its screens for a client: `split` beside a
 * brand panel, `centered` as one card in the middle of the page.
 */
export type SignInLayout = 'centered' | 'split'

/**
 * The kind of organization a session of the client acts for: a customer's
 * (`console`) or the platform (`backoffice`). Step 2 of signing in reads it
 * to resolve the scope.
 */
export type OrganizationKind = 'customer' | 'platform'

/** A site comes back to its callback; a native app signs in on its own screens. */
export type OAuthClientRegistration = {
  id: string
  organizationKind: OrganizationKind
  scopes: string[]
} & (
  | {
      callbackPath: string
      signInLayout: SignInLayout
    }
  | {
      platform: 'native'
    }
)

/**
 * Adds one client to the registry both sides read.
 *
 * It edits the source rather than a JSON file so the entry stays typed and
 * reviewable: a client is a security decision — it names a redirect target the
 * authorization server will honour — and it should show up in a diff as code,
 * beside the ones already there.
 *
 * Writing is idempotent: adding the same audience twice leaves one entry.
 */
export async function registerOAuthClient(
  root: string,
  client: OAuthClientRegistration,
): Promise<void> {
  const path = resolve(root, REGISTRY)
  const source = await readFile(path, 'utf8')

  // A name like `partner-portal` is a valid audience and not an identifier.
  const isIdentifier = /^[a-z_$][\w$]*$/iu.test(client.id)
  const key = isIdentifier ? client.id : `'${client.id}'`
  const alreadyRegistered = source.includes(`\n  ${key}: {`)

  if (alreadyRegistered) {
    return
  }

  // A project with no company says whose role the client's people use.
  const actsFor = source.includes('roleAudience:')
    ? 'roleAudience'
    : 'organizationKind'
  const isNative = 'platform' in client
  const entry = `  ${key}: {
${isNative ? '' : `    callbackPath: '${client.callbackPath}',\n`}    ${actsFor}: '${client.organizationKind}',
${isNative ? `    platform: '${client.platform}',\n` : ''}    scopes: [${client.scopes.map((scope) => `\n      '${scope}',`).join('')}${
    client.scopes.length > 0 ? '\n    ' : ''
  }],
${isNative ? '' : `    signInLayout: '${client.signInLayout}',\n`}  },`
  const registryIsEmpty = source.includes(EMPTY)

  if (registryIsEmpty) {
    await writeFile(
      path,
      source.replace(
        EMPTY,
        `export const CLIENTS: Record<string, OAuthClientConfig> = {\n${entry}\n}`,
      ),
      'utf8',
    )

    return
  }

  const opening = registryOpening(source)

  if (opening === -1) {
    throw new Error(
      `Could not find the client registry in ${REGISTRY}. Add the entry by hand.`,
    )
  }

  const insertAt = source.indexOf('\n', opening) + 1

  await writeFile(
    path,
    `${source.slice(0, insertAt)}${entry}\n${source.slice(insertAt)}`,
    'utf8',
  )
}

/**
 * Where the client list opens in the registry, or -1. `create` writes the
 * `satisfies` form; an older registry is annotated; an empty one is replaced
 * whole. `add audience` asks this before writing anything.
 */
export function registryOpening(source: string): number {
  const registryIsEmpty = source.includes(EMPTY)

  if (registryIsEmpty) {
    return source.indexOf(EMPTY)
  }

  return (
    [
      'export const CLIENTS = {',
      'export const CLIENTS: Record<string, OAuthClientConfig> = {',
    ]
      .map((marker) => source.indexOf(marker))
      .find((index) => index !== -1) ?? -1
  )
}
