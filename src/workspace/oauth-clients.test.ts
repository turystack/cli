import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { beforeEach, describe, expect, it } from 'vitest'

import { registerOAuthClient } from './oauth-clients.js'

const EMPTY_REGISTRY = `export type OAuthClientConfig = {
  callbackPath: string
  scopes: string[]
}

export const CLIENTS: Record<string, OAuthClientConfig> = {}

export type ClientId = keyof typeof CLIENTS
`

describe('registerOAuthClient', () => {
  let root: string
  const registry = () =>
    readFile(
      resolve(root, 'packages/oauth-clients/src/clients.constants.ts'),
      'utf8',
    )

  beforeEach(async () => {
    root = await mkdtemp(resolve(tmpdir(), 'turystack-clients-'))
    await mkdir(resolve(root, 'packages/oauth-clients/src'), {
      recursive: true,
    })
    await writeFile(
      resolve(root, 'packages/oauth-clients/src/clients.constants.ts'),
      EMPTY_REGISTRY,
      'utf8',
    )
  })

  const consoleClient: Parameters<typeof registerOAuthClient>[1] = {
    callbackPath: '/callback',
    id: 'console',
    organizationKind: 'customer',
    scopes: [],
    signInLayout: 'split',
  }

  it('fills the empty registry with the first client', async () => {
    await registerOAuthClient(root, consoleClient)

    const source = await registry()

    expect(source).toContain('console: {')
    expect(source).toContain("callbackPath: '/callback'")
    expect(source).toContain("signInLayout: 'split'")
    expect(source).toContain("organizationKind: 'customer'")
    expect(source).not.toContain('signUp')
    expect(source).toContain('export type ClientId')
  })

  it('adds a second client without losing the first', async () => {
    await registerOAuthClient(root, consoleClient)
    await registerOAuthClient(root, {
      callbackPath: '/callback',
      id: 'app',
      organizationKind: 'customer',
      scopes: [],
      signInLayout: 'centered',
    })

    const source = await registry()

    expect(source).toContain('console: {')
    expect(source).toContain('app: {')
  })

  it('is idempotent, so adding the same audience twice leaves one entry', async () => {
    await registerOAuthClient(root, consoleClient)
    await registerOAuthClient(root, consoleClient)

    const source = await registry()

    expect(source.split('console: {').length - 1).toBe(1)
  })

  /** Unquoted, the key made the whole registry a syntax error. */
  it('quotes a name that is not an identifier, and stays idempotent', async () => {
    const client = {
      ...consoleClient,
      id: 'partner-portal',
    }

    await registerOAuthClient(root, client)
    await registerOAuthClient(root, client)

    const source = await registry()

    expect(source.split("  'partner-portal': {").length - 1).toBe(1)
    expect(source).not.toContain('  partner-portal: {')
  })

  it('adds to the registry `create` writes, which uses `satisfies`', async () => {
    await writeFile(
      resolve(root, 'packages/oauth-clients/src/clients.constants.ts'),
      `export const CLIENTS = {
  console: {
    callbackPath: '/callback',
    scopes: [],
  },
} satisfies Record<string, OAuthClientConfig>
`,
      'utf8',
    )
    await registerOAuthClient(root, {
      callbackPath: '/callback',
      id: 'partner',
      organizationKind: 'customer',
      scopes: [],
      signInLayout: 'split',
    })

    const source = await registry()

    expect(source).toContain('console: {')
    expect(source).toContain('partner: {')
    expect(source).toContain('} satisfies Record<string, OAuthClientConfig>')
  })

  it('writes the scopes it was given', async () => {
    await registerOAuthClient(root, {
      callbackPath: '/callback',
      id: 'console',
      organizationKind: 'customer',
      scopes: [
        'orders:read',
      ],
      signInLayout: 'split',
    })

    expect(await registry()).toContain("'orders:read',")
  })

  it('refuses rather than guessing when the registry is unrecognisable', async () => {
    await writeFile(
      resolve(root, 'packages/oauth-clients/src/clients.constants.ts'),
      'export const SOMETHING_ELSE = {}\n',
      'utf8',
    )

    // A client is a security decision — it names a redirect target the
    // authorization server will honour. Appending it somewhere unverified is
    // worse than stopping and saying so.
    await expect(registerOAuthClient(root, consoleClient)).rejects.toThrow(
      /client registry/u,
    )
  })
})
