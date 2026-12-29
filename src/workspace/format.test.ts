import { mkdtemp, readdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { importGroups } from './biome.js'
import { formatDirectory, scopedFallbackConfig } from './format.js'
import { writeFiles } from './fs.js'

const CLI_DIRECTORY = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * The order the repository's own `biome.jsonc` asks for: Turystack first, the
 * repository's own scope after it. `@ptbase` sorts before `@turystack`, which
 * is what a fallback without the scoped groups did to it.
 */
const ORDERED = `import { defineConfigSchema } from '@turystack/nestjs-config'

import { databaseSchema } from '@ptbase/database'

export const schema = [
  defineConfigSchema,
  databaseSchema,
]
`

describe('formatDirectory with a fallback config', () => {
  it('keeps the import order the repository checks for', async () => {
    const directory = await mkdtemp(resolve(tmpdir(), 'turystack-format-'))

    await writeFiles(directory, {
      'src/schema.ts': ORDERED,
    })
    await formatDirectory(
      directory,
      resolve(CLI_DIRECTORY, 'biome.scaffold.json'),
      {
        kind: 'backend',
        scope: '@ptbase',
      },
    )

    expect(await readFile(resolve(directory, 'src/schema.ts'), 'utf8')).toBe(
      ORDERED,
    )
  }, 30_000)
})

describe("formatDirectory with the repository's own config", () => {
  it('formats without its plugins, and leaves the config as it was', async () => {
    const directory = await mkdtemp(resolve(tmpdir(), 'turystack-format-'))
    const config = `{
  "files": {
    "includes": ["**/src/**/*"]
  },
  "formatter": {
    "indentStyle": "space"
  },
  // A plugin nobody can load: reading it would fail the pass.
  "plugins": [
    "./missing.grit"
  ]
}
`

    await writeFiles(directory, {
      'biome.jsonc': config,
      'package/src/value.ts': 'export   const value = 1',
    })
    await formatDirectory(resolve(directory, 'package'), undefined)

    expect(
      await readFile(resolve(directory, 'package/src/value.ts'), 'utf8'),
    ).toBe('export const value = 1;\n')
    expect(await readdir(directory)).toEqual([
      'biome.jsonc',
      'package',
    ])
    expect(await readFile(resolve(directory, 'biome.jsonc'), 'utf8')).toBe(
      config,
    )
  }, 30_000)
})

describe('scopedFallbackConfig', () => {
  it('replaces the import groups with the scoped ones, and keeps the rest', async () => {
    const config = await scopedFallbackConfig(
      resolve(CLI_DIRECTORY, 'biome.web-scaffold.json'),
      'frontend',
      '@ptbase',
    )

    expect(config).toMatchObject({
      assist: {
        actions: {
          source: {
            organizeImports: {
              options: {
                groups: importGroups('frontend', '@ptbase'),
              },
            },
          },
        },
      },
      formatter: {
        indentWidth: 2,
      },
    })
  })
})
