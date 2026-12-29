import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  listDomains,
  listWebApps,
  parseLocales,
  readAppLocales,
  readWorkspaceLocales,
} from './locales.js'

describe('parseLocales', () => {
  it('keeps the order, so the first locale listed is the base', () => {
    expect(parseLocales('pt-br,en,es')).toEqual([
      'pt-br',
      'en',
      'es',
    ])
  })

  it('ignores the spaces around each entry', () => {
    expect(parseLocales(' en , pt-br ')).toEqual([
      'en',
      'pt-br',
    ])
  })

  /**
   * People write Brazilian Portuguese as `pt-BR` or `pt_BR`. Both mean the
   * `pt-br` folder, which is the value `resolveLocale` answers with.
   */
  it.each([
    [
      'pt-BR',
      'pt-br',
    ],
    [
      'pt_BR',
      'pt-br',
    ],
    [
      'pt_br',
      'pt-br',
    ],
    [
      'EN',
      'en',
    ],
  ])('normalizes %j to %j', (entry, locale) => {
    expect(parseLocales(entry)).toEqual([
      locale,
    ])
  })

  it.each([
    'p',
    'pt br',
    'pt-',
  ])('refuses %j, which is not a locale tag', (entry) => {
    expect(() => parseLocales(entry)).toThrow('not a locale tag')
  })

  it('refuses a locale listed twice under two spellings', () => {
    expect(() => parseLocales('pt-br,pt-BR')).toThrow('listed twice')
  })

  it('refuses a locale the CLI cannot write the screens in', () => {
    expect(() => parseLocales('en,nl')).toThrow('no translations in this CLI')
  })

  it('refuses a locale listed twice', () => {
    expect(() => parseLocales('en,pt-br,en')).toThrow('listed twice')
  })

  it('refuses an empty entry', () => {
    expect(() => parseLocales('en,,pt-br')).toThrow('one entry is empty')
  })
})

async function app(
  root: string,
  name: string,
  locales: string[],
  base: string,
): Promise<string> {
  const directory = resolve(root, 'apps', name)

  for (const locale of locales) {
    await mkdir(resolve(directory, 'src/i18n', locale), {
      recursive: true,
    })
    await writeFile(
      resolve(directory, 'src/i18n', locale, 'index.ts'),
      'export default {}\n',
    )
  }

  await writeFile(
    resolve(directory, 'src/i18n/index.ts'),
    `export const locales = [\n${locales.map((locale) => `  '${locale}',`).join('\n')}\n] as const\n\nexport const baseLocale = '${base}'\n\nexport async function loadMessages() {}\n`,
  )

  return directory
}

describe('readAppLocales', () => {
  it('reads the locales from the folders and the base from the index', async () => {
    const root = await mkdtemp(resolve(tmpdir(), 'turystack-locales-'))
    const directory = await app(
      root,
      'console',
      [
        'en',
        'es',
        'pt-br',
      ],
      'pt-br',
    )

    expect(await readAppLocales(directory)).toEqual({
      baseLocale: 'pt-br',
      locales: [
        'pt-br',
        'en',
        'es',
      ],
      unsupported: [],
    })
  })

  /**
   * `src/i18n` holds more than locales: a `lib/` of helpers is two letters
   * short of looking like one. Reading it as a locale sent `add domain` to
   * write `src/i18n/lib/<domain>` and fail on a barrel that is not there.
   */
  it('ignores a folder that is not a supported locale, or has no barrel', async () => {
    const root = await mkdtemp(resolve(tmpdir(), 'turystack-locales-'))
    const directory = await app(
      root,
      'console',
      [
        'en',
        'pt-br',
      ],
      'en',
    )

    await mkdir(resolve(directory, 'src/i18n/lib'), {
      recursive: true,
    })
    await mkdir(resolve(directory, 'src/i18n/es'), {
      recursive: true,
    })

    expect((await readAppLocales(directory))?.locales).toEqual([
      'en',
      'pt-br',
    ])
  })

  it('reports a locale the app declares that the CLI cannot write', async () => {
    const root = await mkdtemp(resolve(tmpdir(), 'turystack-locales-'))
    const directory = await app(
      root,
      'console',
      [
        'en',
        'nl',
      ],
      'en',
    )

    expect(await readAppLocales(directory)).toEqual({
      baseLocale: 'en',
      locales: [
        'en',
      ],
      unsupported: [
        'nl',
      ],
    })
  })

  it('answers undefined for an app with no src/i18n', async () => {
    const root = await mkdtemp(resolve(tmpdir(), 'turystack-locales-'))

    expect(await readAppLocales(root)).toBeUndefined()
  })
})

describe('the workspace', () => {
  it('finds the web apps by their locale provider, leaving the API out', async () => {
    const root = await mkdtemp(resolve(tmpdir(), 'turystack-locales-'))

    await app(
      root,
      'auth',
      [
        'en',
      ],
      'en',
    )
    await mkdir(resolve(root, 'apps/api/src/i18n/en'), {
      recursive: true,
    })
    await writeFile(resolve(root, 'apps/api/src/i18n/index.ts'), '')

    expect(await listWebApps(root)).toEqual([
      resolve(root, 'apps/auth'),
    ])
  })

  it('reads its locales from the sign-in app first', async () => {
    const root = await mkdtemp(resolve(tmpdir(), 'turystack-locales-'))

    await app(
      root,
      'admin',
      [
        'en',
      ],
      'en',
    )
    await app(
      root,
      'auth',
      [
        'en',
        'pt-br',
      ],
      'en',
    )

    expect((await readWorkspaceLocales(root))?.locales).toEqual([
      'en',
      'pt-br',
    ])
  })

  it('lists the domain packages by folder, and not what crosses them', async () => {
    const root = await mkdtemp(resolve(tmpdir(), 'turystack-locales-'))

    for (const domain of [
      'iam',
      'billing',
      '~orchestration',
    ]) {
      await mkdir(resolve(root, 'domains', domain), {
        recursive: true,
      })
    }

    expect(await listDomains(root)).toEqual([
      'billing',
      'iam',
    ])
  })
})
