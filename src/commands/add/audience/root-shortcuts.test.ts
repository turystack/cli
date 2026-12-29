import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { beforeEach, describe, expect, it } from 'vitest'

import { rootScriptsMissing, writeAppShortcuts } from './root-shortcuts.js'

describe('the root shortcuts of a new app', () => {
  let root: string

  beforeEach(async () => {
    root = await mkdtemp(resolve(tmpdir(), 'turystack-shortcuts-'))
    await writeFile(
      resolve(root, 'package.json'),
      `${JSON.stringify(
        {
          name: 'acme',
          scripts: {
            'console:e2e': 'pnpm --filter ./apps/console run test:e2e',
            'test:e2e':
              'pnpm -r --workspace-concurrency=1 --if-present run test:e2e',
          },
        },
        null,
        2,
      )}\n`,
      'utf8',
    )
  })

  async function scripts() {
    return (
      JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8')) as {
        scripts: Record<string, string>
      }
    ).scripts
  }

  it('writes dev, e2e and e2e:ui for the app, beside the ones already there', async () => {
    expect(await writeAppShortcuts(root, 'partner')).toEqual([
      'partner:dev',
      'partner:e2e',
      'partner:e2e:ui',
    ])

    expect(await scripts()).toEqual({
      'console:e2e': 'pnpm --filter ./apps/console run test:e2e',
      'partner:dev': 'pnpm --filter ./apps/partner run dev',
      'partner:e2e': 'pnpm --filter ./apps/partner run test:e2e',
      'partner:e2e:ui': 'pnpm --filter ./apps/partner run test:e2e:ui',
      'test:e2e': 'pnpm -r --workspace-concurrency=1 --if-present run test:e2e',
    })
  })

  it('keeps a shortcut already there as it is, and writes nothing twice', async () => {
    await writeAppShortcuts(root, 'partner')

    expect(await writeAppShortcuts(root, 'partner')).toEqual([])
    expect(
      Object.keys(await scripts()).filter((name) =>
        name.startsWith('partner:'),
      ),
    ).toHaveLength(3)
  })

  it('refuses a root without scripts before anything is written', async () => {
    await writeFile(resolve(root, 'package.json'), '{"name":"acme"}\n', 'utf8')

    expect(await rootScriptsMissing(root)).toContain('"scripts"')
  })

  it('accepts a root with scripts', async () => {
    expect(await rootScriptsMissing(root)).toBeUndefined()
  })
})
