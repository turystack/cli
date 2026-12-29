import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { exists } from './fs.js'

/**
 * The locales a generated repository can be born with.
 *
 * These, because they are what the CLI can translate: every screen it writes
 * ships its copy in each of them, and `@turystack/react-i18n` ships the UI
 * labels of the same ones. Any other would be an app whose first screen is
 * English pretending to be something else.
 */
export const SUPPORTED_LOCALES = [
  'pt-br',
  'en',
  'es',
  'fr',
  'de',
  'it',
] as const

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

export const DEFAULT_LOCALES: readonly SupportedLocale[] = [
  'pt-br',
]

/**
 * How a locale folder is spelled: lower case, `-` between subtags — `pt-br`,
 * never `pt-BR` or `pt_BR`. It is the spelling `@turystack/i18n` normalizes
 * every tag to, so the folder name is the value `resolveLocale` answers with.
 */
const LOCALE_FOLDER = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/u

/** The BCP 47 tag each locale formats with — what `Intl` and `<html lang>` read. */
export const LOCALE_TAGS: Record<SupportedLocale, string> = {
  de: 'de-DE',
  en: 'en-US',
  es: 'es-ES',
  fr: 'fr-FR',
  it: 'it-IT',
  'pt-br': 'pt-BR',
}

/** Each locale in its own language: how a reader recognizes theirs in a list. */
export const LOCALE_NAMES: Record<SupportedLocale, string> = {
  de: 'Deutsch',
  en: 'English',
  es: 'Español',
  fr: 'Français',
  it: 'Italiano',
  'pt-br': 'Português (Brasil)',
}

export function isSupportedLocale(value: string): value is SupportedLocale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value)
}

export function isLocaleFolder(value: string): boolean {
  return LOCALE_FOLDER.test(value)
}

/**
 * The folder spelling of a tag a person typed: lower case, `-` between
 * subtags. `pt-BR` and `pt_BR` are how people write Brazilian Portuguese, and
 * both mean the `pt-br` folder — refusing them would only make the person
 * retype what the CLI already understood.
 */
export function normalizeLocale(entry: string): string {
  return entry.trim().toLowerCase().replaceAll('_', '-')
}

/**
 * Reads `--locales en,pt-br` into the list a repository is created with.
 *
 * The first one is the base: its messages are the contract every other locale
 * is checked against. Order is kept, so `pt-br,en` makes Portuguese the base.
 * Each entry is normalized first (`pt-BR` → `pt-br`); what is still not a
 * locale the CLI has translations for is refused.
 */
export function parseLocales(raw: string): SupportedLocale[] {
  const entries = raw.split(',').map((entry) => entry.trim())

  const hasEmptyEntry = entries.some((entry) => entry === '')

  if (hasEmptyEntry) {
    throw new Error(
      'Locales are a comma-separated list, such as en,pt-br — one entry is empty.',
    )
  }

  const parsed: SupportedLocale[] = []

  for (const entry of entries) {
    const locale = normalizeLocale(entry)

    const isLocaleTag = isLocaleFolder(locale)

    if (!isLocaleTag) {
      throw new Error(
        `"${entry}" is not a locale tag. Use a language with an optional region, such as pt-br.`,
      )
    }

    const supported = isSupportedLocale(locale)

    if (!supported) {
      throw new Error(
        `"${entry}" has no translations in this CLI. Supported: ${SUPPORTED_LOCALES.join(', ')}.`,
      )
    }

    const listedTwice = parsed.includes(locale)

    if (listedTwice) {
      throw new Error(`"${locale}" is listed twice.`)
    }

    parsed.push(locale)
  }

  return parsed
}

export type AppLocales = {
  baseLocale: string
  locales: string[]
  /**
   * Locales the app declares that the CLI has no translations for — added to
   * the app by hand. A command that writes copy into every locale refuses to
   * run rather than leave one of them without it.
   */
  unsupported: string[]
}

const BASE_LOCALE = /export const baseLocale\s*(?::[^=]+)?=\s*'([^']+)'/u

const DECLARED_LOCALES = /export const locales\s*=\s*\[([^\]]*)\]/u

function declaredLocales(index: string): string[] {
  const list = DECLARED_LOCALES.exec(index)?.[1]

  return list
    ? [
        ...list.matchAll(/'([^']+)'/gu),
      ].map((match) => match[1] ?? '')
    : []
}

/**
 * The locales one generated app already has, read from its `src/i18n`.
 *
 * There is no workspace manifest to ask, and the folders are the truth anyway:
 * a locale is the folder its messages live in. A folder counts only when it is
 * a locale the CLI supports and holds the locale's barrel (`index.ts`) — so
 * `src/i18n/lib/` or a half-deleted locale is never read as one. The base is
 * the one `src/i18n/index.ts` names; without that file there is nothing to
 * extend.
 */
export async function readAppLocales(
  app: string,
): Promise<AppLocales | undefined> {
  const directory = resolve(app, 'src/i18n')
  const index = resolve(directory, 'index.ts')
  const indexExists = await exists(index)

  if (!indexExists) {
    return undefined
  }

  const entries = await readdir(directory, {
    withFileTypes: true,
  })
  const locales: string[] = []

  for (const entry of entries) {
    const isDirectory = entry.isDirectory()

    if (!isDirectory) {
      continue
    }

    const supported = isSupportedLocale(entry.name)

    if (!supported) {
      continue
    }

    const hasIndex = await exists(resolve(directory, entry.name, 'index.ts'))

    if (hasIndex) {
      locales.push(entry.name)
    }
  }

  locales.sort()

  const source = await readFile(index, 'utf8')
  const declared = BASE_LOCALE.exec(source)?.[1]
  const unsupported = declaredLocales(source).filter(
    (locale) => !isSupportedLocale(locale),
  )

  if (locales.length === 0) {
    return undefined
  }

  let baseLocale = locales[0] ?? 'en'

  if (declared) {
    const declaredIsShipped = locales.includes(declared)

    if (declaredIsShipped) {
      baseLocale = declared
    }
  }

  return {
    baseLocale,
    locales: [
      baseLocale,
      ...locales.filter((locale) => locale !== baseLocale),
    ],
    unsupported,
  }
}

/**
 * Every web app in `apps/` that carries `src/i18n`. The API has a `src/i18n`
 * too, and is told apart by what only a web app's has: a catalog that loads
 * each locale on demand (\`loadMessages\`); the API bundles every locale.
 */
async function loadsLocalesOnDemand(app: string): Promise<boolean> {
  const index = resolve(app, 'src/i18n/index.ts')
  const indexExists = await exists(index)

  if (!indexExists) {
    return false
  }

  const source = await readFile(index, 'utf8')

  return source.includes('export async function loadMessages(')
}

export async function listWebApps(root: string): Promise<string[]> {
  const apps = resolve(root, 'apps')
  const appsExist = await exists(apps)

  if (!appsExist) {
    return []
  }

  const entries = await readdir(apps, {
    withFileTypes: true,
  })
  const found: string[] = []

  for (const entry of entries) {
    const isDirectory = entry.isDirectory()

    if (!isDirectory) {
      continue
    }

    const isWebApp = await loadsLocalesOnDemand(resolve(apps, entry.name))

    if (isWebApp) {
      found.push(resolve(apps, entry.name))
    }
  }

  return found.sort()
}

/**
 * The locales the repository's web apps ship, read from the first one that
 * has any — the sign-in app when it is there, since every repository has it.
 * `undefined` for a repository created before its apps had `src/i18n`.
 */
export async function readWorkspaceLocales(
  root: string,
): Promise<AppLocales | undefined> {
  const apps = await listWebApps(root)
  const auth = resolve(root, 'apps/auth')

  for (const app of [
    ...apps.filter((candidate) => candidate === auth),
    ...apps.filter((candidate) => candidate !== auth),
  ]) {
    const locales = await readAppLocales(app)

    if (locales) {
      return locales
    }
  }

  return undefined
}

/** The domain packages under `domains/`, by folder name; `~orchestration` crosses them and is none. */
export async function listDomains(root: string): Promise<string[]> {
  const domains = resolve(root, 'domains')
  const domainsExist = await exists(domains)

  if (!domainsExist) {
    return []
  }

  const entries = await readdir(domains, {
    withFileTypes: true,
  })

  return entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('~'))
    .map((entry) => entry.name)
    .sort()
}
