import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import {
  API_TURYSTACK,
  DATABASE_TURYSTACK,
  DOMAIN_PACKAGES,
  IAM_TURYSTACK,
  ROOT_TURYSTACK,
  SEARCH_TURYSTACK,
  WEB_TURYSTACK,
} from '../commands/create/dependencies.js'
import { exists } from './fs.js'
import { TURYSTACK_PACKAGES } from './turystack.js'

const SOURCE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

/**
 * The table this CLI writes into a generated manifest, against the packages on
 * disk.
 *
 * It exists because the table was wrong for a long time and nothing said so:
 * every entry read `0.0.x` while the packages had moved to `1.x`, so
 * the registry default produced a repository asking for versions nobody had published.
 * A table nothing compares is a table that drifts, and the drift only surfaces
 * at someone else's install.
 *
 * The comparison is skipped rather than failed when the source root is not
 * reachable — the published CLI runs from `node_modules`, where these
 * directories do not exist.
 */
// The libraries' checkouts, side by side: a clone of this repository alone
// has none, and what compares against them shows as skipped, never as passed.
const HAS_SOURCE_ROOT = existsSync(
  resolve(SOURCE_ROOT, 'nestjs-server/package.json'),
)

describe('TURYSTACK_PACKAGES', () => {
  it.skipIf(!HAS_SOURCE_ROOT)(
    'maps every package to a directory that exists in the source root',
    async () => {
      const missing: string[] = []

      for (const [name, entry] of Object.entries(TURYSTACK_PACKAGES)) {
        const manifest = resolve(SOURCE_ROOT, entry.directory, 'package.json')

        const manifestExists = await exists(manifest)

        if (!manifestExists) {
          missing.push(`${name} → ${entry.directory}`)
        }
      }

      // A directory that vanished means the package was removed or renamed and
      // this table still offers it.
      expect(missing).toEqual([])
    },
  )

  it.skipIf(!HAS_SOURCE_ROOT)(
    'declares the version each package actually carries',
    async () => {
      const drifted: string[] = []

      for (const [name, entry] of Object.entries(TURYSTACK_PACKAGES)) {
        const manifest = resolve(SOURCE_ROOT, entry.directory, 'package.json')

        const manifestExists = await exists(manifest)

        if (!manifestExists) {
          continue
        }

        const onDisk = (
          JSON.parse(await readFile(manifest, 'utf8')) as {
            version: string
          }
        ).version

        if (onDisk !== entry.version) {
          drifted.push(`${name}: table ${entry.version}, package ${onDisk}`)
        }
      }

      expect(drifted).toEqual([])
    },
  )

  it.skipIf(!HAS_SOURCE_ROOT)(
    'has every Turystack package its own entries depend on, so a checkout installs whole',
    async () => {
      const missing: string[] = []

      for (const [name, entry] of Object.entries(TURYSTACK_PACKAGES)) {
        const manifest = JSON.parse(
          await readFile(
            resolve(SOURCE_ROOT, entry.directory, 'package.json'),
            'utf8',
          ),
        ) as Manifest

        for (const dependency of Object.keys({
          ...manifest.dependencies,
          ...manifest.peerDependencies,
        })) {
          if (
            dependency.startsWith('@turystack/') &&
            !(dependency in TURYSTACK_PACKAGES)
          ) {
            missing.push(`${name} → ${dependency}`)
          }
        }
      }

      expect(missing).toEqual([])
    },
  )

  it('names every entry after the directory it points at', () => {
    const mismatched = Object.entries(TURYSTACK_PACKAGES)
      .filter(([name, entry]) => name !== `@turystack/${entry.directory}`)
      .map(([name]) => name)

    expect(mismatched).toEqual([])
  })
})

type Manifest = {
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  peerDependenciesMeta?: Record<
    string,
    {
      optional?: boolean
    }
  >
}

/**
 * The Turystack peers a set leaves out. pnpm auto-installs a peer nobody
 * declared from the registry, and a `file:` library is copied once per peer
 * set: `domains/iam` without `@turystack/nestjs-config` got the published one
 * while `apps/api` got the local one, the workspace held two
 * `nestjs-database`, `nestjs-context` and `nestjs-access`, and the API failed
 * at boot resolving `DatabaseRepository` across them.
 */
async function undeclaredPeers(packages: readonly string[]): Promise<string[]> {
  const missing: string[] = []

  for (const name of packages) {
    const entry = TURYSTACK_PACKAGES[name]

    if (!entry) {
      continue
    }

    const manifest = JSON.parse(
      await readFile(
        resolve(SOURCE_ROOT, entry.directory, 'package.json'),
        'utf8',
      ),
    ) as Manifest

    for (const peer of Object.keys(manifest.peerDependencies ?? {})) {
      const turystackPeer = peer.startsWith('@turystack/')

      if (!turystackPeer) {
        continue
      }

      if (manifest.peerDependenciesMeta?.[peer]?.optional) {
        continue
      }

      const declared = packages.includes(peer)

      if (!declared) {
        missing.push(`${name} → ${peer}`)
      }
    }
  }

  return missing
}

describe('the Turystack sets a generated package declares', () => {
  it.skipIf(!HAS_SOURCE_ROOT).each([
    [
      'ROOT_TURYSTACK',
      ROOT_TURYSTACK,
    ],
    [
      'DATABASE_TURYSTACK',
      DATABASE_TURYSTACK,
    ],
    [
      'IAM_TURYSTACK',
      IAM_TURYSTACK,
    ],
    [
      'API_TURYSTACK',
      API_TURYSTACK,
    ],
    [
      'WEB_TURYSTACK',
      WEB_TURYSTACK,
    ],
    [
      'DOMAIN_PACKAGES',
      DOMAIN_PACKAGES,
    ],
    [
      'SEARCH_TURYSTACK',
      SEARCH_TURYSTACK,
    ],
  ] as const)(
    '%s declares every Turystack peer of what it lists',
    async (_, packages) => {
      expect(await undeclaredPeers(packages)).toEqual([])
    },
  )
})
