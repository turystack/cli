import { existsSync, readFileSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import {
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from '../../../workspace/locales.js'
import { DEFAULT_FEATURES, featuresOf } from '../questions/features.js'
import {
  type Copy,
  type CopyTree,
  FRAMEWORK_ERROR_CODES,
  generateApiI18nFiles,
  generateWebI18nFiles,
  generateWorkersI18nFiles,
  isReservedNamespace,
  LOCAL_WEB_NAMESPACES,
  namespaceRegistration,
  PREFIXED_DENIAL_CODES,
  RESERVED_NAMESPACES,
  renderMessageTree,
  signInScreenMessages,
  WEB_NAMESPACES,
  type WebAppKind,
} from './i18n.js'
import { generateIamFiles } from './iam.js'
import { copyFor } from './web-copy-conditions.js'
import { iamScreensCopy, navigationCopy } from './web-iam-copy.js'

const SOURCE_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../..',
)

// The libraries' checkouts, side by side: a clone of this repository alone
// has none, and what compares against them shows as skipped, never as passed.
const HAS_SOURCE_ROOT = existsSync(
  resolve(SOURCE_ROOT, 'nestjs-server/package.json'),
)

/** Every locale the CLI writes, English first: the base the cases compare with. */
const ALL_LOCALES: SupportedLocale[] = [
  'en',
  ...SUPPORTED_LOCALES.filter((locale) => locale !== 'en'),
]

/** Every locale but the English base. */
const TRANSLATIONS = ALL_LOCALES.slice(1)

function web(
  kind: WebAppKind,
  locales: SupportedLocale[] = ALL_LOCALES,
  domains: string[] = [],
) {
  return generateWebI18nFiles({
    baseLocale: locales[0] ?? 'en',
    domains,
    kind,
    locales,
    scope: '@acme',
  })
}

/**
 * The English words another language writes the same way. Listed one by one, so
 * a sentence left in English still fails.
 */
const COGNATES: Partial<Record<SupportedLocale, readonly string[]>> = {
  de: [
    'Code',
    'Name',
    'Person',
    'Standard',
    'Status',
    'Team',
  ],
  fr: [
    'Code',
    'Contact',
    'Identification',
    'Invitation',
    'Invitations',
    'Notifications',
    'Options',
    'Photo',
    'Sessions',
    'Standard',
  ],
  it: [
    'Account',
    'Home',
    'Password',
    'Standard',
    'Team',
  ],
  'pt-br': [
    'E-mail',
  ],
}

/** Every `key: 'text'` leaf of a generated namespace file, by dotted path. */
function leaves(source: string): Map<string, string> {
  const found = new Map<string, string>()
  const path: string[] = []

  for (const line of source.split('\n')) {
    const branch = /^(\s*)(['\w-]+): \{$/u.exec(line)
    const leaf = /^(\s*)(['\w-]+): '((?:[^'\\]|\\.)*)',$/u.exec(line)

    if (branch) {
      path.length = ((branch[1] ?? '').length - 2) / 2
      path.push((branch[2] ?? '').replaceAll("'", ''))
    } else if (leaf) {
      path.length = ((leaf[1] ?? '').length - 2) / 2
      found.set(
        [
          ...path,
          (leaf[2] ?? '').replaceAll("'", ''),
        ].join('.'),
        leaf[3] ?? '',
      )
    }
  }

  return found
}

describe('generateWebI18nFiles', () => {
  it('writes every namespace in every locale, and a barrel per locale', () => {
    const files = web('audience', undefined, [
      'billing',
    ])

    for (const locale of ALL_LOCALES) {
      for (const namespace of [
        'app',
        'iam',
        'billing',
      ]) {
        expect(files).toHaveProperty([
          `src/i18n/${locale}/${namespace}/index.ts`,
        ])
      }

      expect(files).toHaveProperty([
        `src/i18n/${locale}/index.ts`,
      ])
    }
  })

  /**
   * The libraries' error messages are the library's to word (item 16): the
   * barrel spreads \`libraryErrorMessages\` of \`@turystack/react-i18n\`, and the
   * app writes none of those namespaces itself.
   */
  it('takes the libraries’ error messages from @turystack/react-i18n', () => {
    const files = web('audience')

    for (const locale of ALL_LOCALES) {
      const barrel = files[`src/i18n/${locale}/index.ts`] ?? ''

      expect(barrel).toContain(
        "import { libraryErrorMessages } from '@turystack/react-i18n'",
      )
      expect(barrel).toMatch(
        new RegExp(
          `export default \\{\\n  \\.\\.\\.libraryErrorMessages(?:\\.${locale}|\\['${locale}'\\]),`,
          'u',
        ),
      )

      for (const namespace of [
        'access',
        'database',
        'i18n',
        'oauth',
        'rate_limit',
        'social_auth',
        'validation',
      ]) {
        expect(
          files[`src/i18n/${locale}/${namespace}/index.ts`],
        ).toBeUndefined()
      }
    }

    expect(files['src/i18n/use-error-text.ts']).toBeUndefined()
    expect(files['src/i18n/locale-provider.tsx']).toBeUndefined()
  })

  it('hands LocaleProvider a typed catalog', () => {
    const index = web('auth')['src/i18n/index.ts'] ?? ''

    expect(index).toContain(
      "import type { LocaleCatalog } from '@turystack/react-i18n'",
    )
    expect(index).toContain(
      'export const catalog: LocaleCatalog<Locale, Messages> = {',
    )
  })

  /**
   * The base is the contract: `as const` keeps its messages literal, which is
   * what use-intl reads keys and ICU arguments from. Every other locale is
   * checked against it, so a missing key fails `tsc` where it is missing.
   */
  it('makes the base the contract and checks every other locale against it', () => {
    const files = web('auth')

    expect(files['src/i18n/en/iam/index.ts']).toMatch(/\} as const\n$/u)
    expect(files['src/i18n/pt-br/iam/index.ts']).toContain(
      "import type en from '../../en/iam/index.js'",
    )
    expect(files['src/i18n/pt-br/iam/index.ts']).toMatch(
      /\} satisfies LocaleMessages<typeof en>\n$/u,
    )
    expect(files['src/i18n/es/index.ts']).toMatch(
      /\} satisfies LocaleMessages<typeof en>\n$/u,
    )
  })

  it('takes the first locale as the base, whichever it is', () => {
    const files = web('auth', [
      'pt-br',
      'en',
    ])

    expect(files['src/i18n/pt-br/app/index.ts']).toMatch(/as const\n$/u)
    expect(files['src/i18n/en/app/index.ts']).toContain(
      "import type ptBr from '../../pt-br/app/index.js'",
    )
    expect(files['src/i18n/index.ts']).toContain(
      "export const baseLocale = 'pt-br'",
    )
  })

  it.each([
    'auth',
    'audience',
  ] as const)('gives the %s app the same keys in every locale', (kind) => {
    const files = web(kind, undefined, [
      'billing',
    ])

    for (const namespace of [
      ...LOCAL_WEB_NAMESPACES,
      'billing',
    ]) {
      const base = [
        ...leaves(files[`src/i18n/en/${namespace}/index.ts`] ?? '').keys(),
      ]

      expect(base.length).toBeGreaterThan(0)

      for (const locale of TRANSLATIONS) {
        expect([
          ...leaves(
            files[`src/i18n/${locale}/${namespace}/index.ts`] ?? '',
          ).keys(),
        ]).toEqual(base)
      }
    }
  })

  /**
   * A second locale that repeats the English is an app that says it speaks
   * Portuguese and does not.
   */
  it.each([
    'auth',
    'audience',
  ] as const)(
    'translates every message of the %s app rather than copying the base',
    (kind) => {
      const files = web(kind, undefined, [
        'billing',
      ])

      for (const namespace of [
        ...LOCAL_WEB_NAMESPACES,
        'billing',
      ]) {
        const base = leaves(files[`src/i18n/en/${namespace}/index.ts`] ?? '')

        for (const locale of TRANSLATIONS) {
          const translated = leaves(
            files[`src/i18n/${locale}/${namespace}/index.ts`] ?? '',
          )

          for (const [key, text] of base) {
            // A symbol, a year and the name: the copyright reads the same everywhere.
            if (key === 'brand.copyright') {
              continue
            }

            // A placeholder is an example of the value (\`000000\`, a name):
            // it may read the same in every language.
            const isPlaceholder = /placeholder$/iu.test(key)

            if (isPlaceholder) {
              continue
            }

            // The same word in both languages, by review: `Code` in German.
            const isCognate = COGNATES[locale]?.includes(text) ?? false

            if (isCognate) {
              continue
            }

            expect(
              translated.get(key),
              `${locale} ${namespace}.${key}`,
            ).not.toBe(text)
          }
        }
      }
    },
  )

  it('gives every iam code a translation, so errorText finds it', () => {
    const iam = leaves(web('audience')['src/i18n/en/iam/index.ts'] ?? '')

    for (const code of [
      'already_registered',
      'invalid_credentials',
      'out_of_scope',
      'organization_name_required',
      'organization_suspended',
    ]) {
      expect(iam.has(`errors.${code}`), code).toBe(true)
    }
  })

  /**
   * The codes an API answers with before any domain exists: the validation
   * code its OpenAPI document gives a 400, the unprefixed codes of
   * `@turystack/exceptions`, and the `not_found` every module raises. Without
   * an entry, pt-br read them in the API's English.
   */
  it.each(ALL_LOCALES)('words the framework codes in %s', (locale) => {
    const files = web('auth')
    const app = leaves(files[`src/i18n/${locale}/app/index.ts`] ?? '')
    const iam = leaves(files[`src/i18n/${locale}/iam/index.ts`] ?? '')

    // \`validation.invalid_payload\` is worded by @turystack/react-i18n.
    expect(iam.has('errors.not_found')).toBe(true)
    // `ValidationError` thrown on its own: the transform has no status for
    // it, the category class names the code.
    expect(FRAMEWORK_ERROR_CODES).toContain('VALIDATION_ERROR')

    for (const code of FRAMEWORK_ERROR_CODES) {
      expect(app.has(`errors.${code.toLowerCase()}`), code).toBe(true)
    }

    expect(files[`src/i18n/${locale}/index.ts`]).toContain(
      '...libraryErrorMessages',
    )
  })

  it('gives a domain namespace the words for its not_found in every locale', () => {
    const files = web('audience', undefined, [
      'billing',
    ])

    expect(
      leaves(files['src/i18n/pt-br/billing/index.ts'] ?? '').get(
        'errors.not_found',
      ),
    ).toBe('Este item não existe mais.')
  })

  it('puts the sign-in copy in the auth app and the profile copy in a product app', () => {
    // The sign-in screen's words have one owner, the oauth-clients package
    // (STR-11): the sign-in app's catalogue reads them from there.
    expect(web('auth')['src/i18n/en/iam/index.ts']).toMatch(
      /^import \{ signInMessages \} from '@acme\/oauth-clients\/i18n'\n\nexport default \{/u,
    )
    expect(web('auth')['src/i18n/en/iam/index.ts']).toContain(
      '  signIn: signInMessages.en,\n  signUp: {',
    )
    expect(web('auth')['src/i18n/pt-br/iam/index.ts']).toContain(
      "import type { LocaleMessages } from '@turystack/i18n'\n\nimport { signInMessages } from '@acme/oauth-clients/i18n'\n\nimport type en from '../../en/iam/index.js'\n",
    )
    expect(web('auth')['src/i18n/pt-br/iam/index.ts']).toContain(
      '  signIn: signInMessages.ptBr,',
    )
    expect(web('auth')['src/i18n/en/iam/index.ts']).not.toContain('signIn: {')
    expect(web('auth')['src/i18n/en/iam/index.ts']).not.toContain('profile: {')
    expect(web('audience')['src/i18n/en/iam/index.ts']).toContain('profile: {')
  })

  it('leaves the language switch out of an app with one language', () => {
    const single = web('audience', [
      'en',
    ])

    expect(
      Object.keys(single).some((path) => path.includes('locale-switcher')),
    ).toBe(false)
    expect(single).not.toHaveProperty([
      'src/i18n/use-profile-locale.ts',
    ])
    expect(single['src/i18n/en/app/index.ts']).not.toContain('label')
  })

  /** The switch and the profile's locale are the shared package's (item 19). */
  it('writes no language switch of its own in either kind', () => {
    for (const kind of [
      'auth',
      'audience',
    ] as const) {
      expect(
        Object.keys(web(kind)).filter((path) => {
          const isLocaleFeature = path.startsWith('src/features/locale/')

          if (isLocaleFeature) {
            return true
          }

          return path.startsWith('src/i18n/use-profile-')
        }),
      ).toEqual([])
    }
  })

  it('registers the types in use-intl, where 4.16 accepts an augmentation', () => {
    expect(web('auth')['src/i18n/use-intl.d.ts']).toContain(
      "declare module 'use-intl' {",
    )
  })

  it('loads each locale on demand, one import per locale', () => {
    const index = web('auth')['src/i18n/index.ts'] ?? ''

    expect(index).toContain("en: () => import('./en/index.js')")
    expect(index).toContain("'pt-br': () => import('./pt-br/index.js')")
    expect(index).toContain('export async function loadMessages(')
  })

  // tsc holds every key (satisfies LocaleMessages<typeof en>), and
  // gate:messages-match-base the placeholders: no test of the catalogue.
  it('types every other locale against the base, and writes no catalogue test', () => {
    expect(web('auth')).not.toHaveProperty([
      'src/i18n/messages.test.ts',
    ])
    expect(web('auth')['src/i18n/pt-br/iam/index.ts']).toContain(
      "import type en from '../../en/iam/index.js'",
    )
    expect(web('auth')['src/i18n/pt-br/iam/index.ts']).toContain(
      'satisfies LocaleMessages<typeof en>',
    )
  })

  it('leaves the markers add domain registers a namespace by', () => {
    for (const locale of [
      'en',
      'pt-br',
    ]) {
      const barrel = web('auth')[`src/i18n/${locale}/index.ts`] ?? ''

      expect(barrel).toContain('// turystack:i18n-imports')
      expect(barrel).toContain('  // turystack:i18n-namespaces')
    }
  })
})

/**
 * Every code a generated API answers with by default, by the namespace its
 * prefix names (ERR-9), with its words in every locale the CLI writes. The
 * list is the contract as `AppErrorTransform` and the libraries spell it on
 * 2026-10-24; the source-root tests below keep it honest against the code.
 */
const DEFAULT_API_CODES = [
  'validation.invalid_payload',
  'access.unauthorized',
  'access.forbidden',
  'iam.not_found',
  'oauth.invalid_request',
  'oauth.invalid_grant',
  'social_auth.unauthorized',
  'database.invalid_cursor',
  'database.cursor_sort_mismatch',
  'database.cursor_expired',
  'database.duplicate_key',
  'database.stale_record',
  'database.transaction_conflict',
  'i18n.messages_invalid',
  'i18n.message_failed',
  'i18n.loader_timeout',
  'rate_limit.exceeded',
]

/** The prefixed code literals a library's source raises, tests left out. */
async function libraryCodes(
  directory: string,
  prefix: string,
): Promise<string[]> {
  const found = new Set<string>()
  const pattern = new RegExp(`'(${prefix}\\.[a-z_]+)'`, 'gu')

  async function walk(path: string): Promise<void> {
    for (const entry of await readdir(path, {
      withFileTypes: true,
    })) {
      const child = resolve(path, entry.name)
      const isDirectory = entry.isDirectory()

      if (isDirectory) {
        await walk(child)
        continue
      }

      const isTypeScript = entry.name.endsWith('.ts')

      if (!isTypeScript) {
        continue
      }

      const isTest = /\.(test|spec|e2e)\.ts$/u.test(entry.name)

      if (isTest) {
        continue
      }

      for (const match of (await readFile(child, 'utf8')).matchAll(pattern)) {
        found.add(match[1] ?? '')
      }
    }
  }

  await walk(resolve(SOURCE_ROOT, directory, 'src'))

  return [
    ...found,
  ].sort()
}

/**
 * The words \`@turystack/react-i18n\` ships for a library's codes, in one
 * locale, read from its source: \`<namespace>.errors.<key>\` paths.
 */
function libraryWords(locale: string): Set<string> {
  const path = resolve(
    SOURCE_ROOT,
    `react-i18n/src/library-error-messages/library-error-messages.${locale}.ts`,
  )
  const words = new Set<string>()
  let namespace = ''

  const fileExists = existsSync(path)

  if (!fileExists) {
    return words
  }

  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const top = /^ {2}(\w+): \{$/u.exec(line)
    const leaf = /^ {6}(\w+):/u.exec(line)

    if (top) {
      namespace = top[1] ?? ''
    } else if (leaf) {
      words.add(`${namespace}.${leaf[1]}`)
    }
  }

  return words
}

/** Whether the dictionary of `kind` in `locale` has words for `code`. */
function hasWords(kind: WebAppKind, locale: string, code: string): boolean {
  const dot = code.indexOf('.')
  const files = web(kind)

  if (dot === -1) {
    return leaves(files[`src/i18n/${locale}/app/index.ts`] ?? '').has(
      `errors.${code.toLowerCase()}`,
    )
  }

  const prefix = code.slice(0, dot)
  const local = files[`src/i18n/${locale}/${prefix}/index.ts`]

  if (local === undefined) {
    // A library's code: worded by @turystack/react-i18n, which every locale
    // barrel spreads. The published CLI has no source root to read it from.
    const words = libraryWords(locale)

    if (words.size === 0) {
      return true
    }

    return words.has(code)
  }

  return leaves(local).has(`errors.${code.slice(dot + 1)}`)
}

describe('the codes a generated API answers with', () => {
  it.each([
    'auth',
    'audience',
  ] as const)('have words in every locale of the %s app', (kind) => {
    const missing = DEFAULT_API_CODES.flatMap((code) =>
      ALL_LOCALES.filter((locale) => !hasWords(kind, locale, code)).map(
        (locale) => `${locale} ${code}`,
      ),
    )

    expect(missing).toEqual([])
  })

  it('include every code of the generated iam catalogue', () => {
    const catalogue =
      generateIamFiles({
        dependencies: {},
        devDependencies: {},
        features: DEFAULT_FEATURES,
        scope: '@acme',
      })['src/support/iam.exceptions.ts'] ?? ''
    const names = [
      ...catalogue.matchAll(/^ {6}'([a-z_]+)',$/gmu),
    ].map((match) => `iam.${match[1]}`)

    expect(names.length).toBeGreaterThan(10)

    for (const kind of [
      'auth',
      'audience',
    ] as const) {
      expect(names.filter((code) => !hasWords(kind, 'pt-br', code))).toEqual([])
    }
  })

  /**
   * The guards answer `access.unauthorized` and `access.forbidden`; a catalogue
   * entry of the same name would be a second code for one refusal.
   */
  it('keeps unauthorized and forbidden out of the generated catalogue', () => {
    const catalogue =
      generateIamFiles({
        dependencies: {},
        devDependencies: {},
        features: DEFAULT_FEATURES,
        scope: '@acme',
      })['src/support/iam.exceptions.ts'] ?? ''

    expect(catalogue).not.toMatch(/^ {6}'(unauthorized|forbidden)',$/mu)
    expect(catalogue).toContain("(typeof AccessForbiddenException)['code']")
  })

  /**
   * The client translates by code, so "an unknown address answers exactly
   * like a wrong password" is a claim about the code: two messages can match
   * while the codes differ.
   */
  it('proves sign-in parity on the code, not on the message', () => {
    const test =
      generateIamFiles({
        dependencies: {},
        devDependencies: {},
        features: DEFAULT_FEATURES,
        scope: '@acme',
      })[
        'src/use-cases/user/verify-user-password/verify-user-password.use-case.test.ts'
      ] ?? ''

    expect(test).toContain('code: iamExceptions.invalidCredentials.code,')
    expect(test).not.toContain('error.message')
  })

  /**
   * The founder role missing is a seed that never ran: a 404 logged at
   * `warn` told the client to look elsewhere and the operator nothing.
   */
  it('answers a missing seeded role as a server failure', () => {
    const files = generateIamFiles({
      dependencies: {},
      devDependencies: {},
      features: DEFAULT_FEATURES,
      scope: '@acme',
    })
    const catalogue = files['src/support/iam.exceptions.ts'] ?? ''
    const signUpTest =
      files[
        'src/use-cases/role/get-shipped-role/get-shipped-role.use-case.test.ts'
      ] ?? ''

    expect(catalogue).toMatch(
      /internalServerError: \[\s+'role_not_found',\s+\]/u,
    )
    expect(catalogue.slice(catalogue.indexOf('notFound:'))).not.toContain(
      "'role_not_found'",
    )
    expect(signUpTest).toContain(
      "it('answers a missing founder role as a server failure'",
    )
    expect(signUpTest).toContain('statusCode: 500,')
  })

  it('treats the ACL guard refusal as a denial', () => {
    expect(PREFIXED_DENIAL_CODES).toContain('access.forbidden')
  })

  it.skipIf(!HAS_SOURCE_ROOT).each([
    [
      'nestjs-access',
      'access',
    ],
    [
      'nestjs-oauth',
      'oauth',
    ],
    [
      'nestjs-social-auth',
      'social_auth',
    ],
    [
      'nestjs-database',
      'database',
    ],
    [
      'nestjs-i18n',
      'i18n',
    ],
    [
      'nestjs-server',
      'validation',
    ],
    [
      'nestjs-rate-limit',
      'rate_limit',
    ],
  ])('cover every %s code in the source root', async (directory, prefix) => {
    const codes = await libraryCodes(directory, prefix)

    expect(codes.length).toBeGreaterThan(0)
    expect(codes.filter((code) => !DEFAULT_API_CODES.includes(code))).toEqual(
      [],
    )
  })

  /**
   * Two sources answer with a bare category code: the status map of
   * `AppErrorTransform`, and the default code of a category class of
   * `@turystack/exceptions` thrown on its own. `VALIDATION_ERROR` is only in
   * the second — pt-br read it in English.
   */
  it.skipIf(!HAS_SOURCE_ROOT)(
    'cover every category code AppErrorTransform maps and every category class defaults to',
    async () => {
      const transform = resolve(
        SOURCE_ROOT,
        'nestjs-server/src/transforms/app-error.transform.ts',
      )
      const classes = resolve(
        SOURCE_ROOT,
        'exceptions/src/error-handling/error-handling.ts',
      )

      const categories = [
        ...(await readFile(transform, 'utf8')).matchAll(
          /^\t\d{3}: '([A-Z_]+)',$/gmu,
        ),
      ].map((match) => match[1] ?? '')
      const defaults = [
        ...(await readFile(classes, 'utf8')).matchAll(/code = '([A-Z_]+)'/gu),
      ].map((match) => match[1] ?? '')

      expect(categories).toContain('INTERNAL_SERVER_ERROR')
      expect(defaults).toContain('VALIDATION_ERROR')
      expect(
        [
          ...FRAMEWORK_ERROR_CODES,
        ].sort(),
      ).toEqual(
        [
          ...new Set([
            ...categories,
            ...defaults,
          ]),
        ].sort(),
      )
    },
  )
})

describe('RESERVED_NAMESPACES', () => {
  it('holds every namespace the CLI writes and every library prefix', () => {
    for (const name of [
      ...WEB_NAMESPACES,
      'http',
      'email',
      'lock',
      'rate_limit',
      'storage',
      'idempotency',
      'resilience',
    ]) {
      expect(RESERVED_NAMESPACES, name).toContain(name)
    }
  })

  it('reads a kebab-case name with _ for -', () => {
    expect(isReservedNamespace('rate-limit')).toBe(true)
    expect(isReservedNamespace('social-auth')).toBe(true)
    expect(isReservedNamespace('orders')).toBe(false)
  })
})

describe('namespaceRegistration', () => {
  it('imports a snake_case domain under a camelCase name', () => {
    expect(namespaceRegistration('order_item')).toEqual({
      import: "import orderItem from './order_item/index.js'",
      key: "  'order_item': orderItem,",
    })
  })

  it('imports a kebab-case domain under a camelCase name and keys it as written', () => {
    expect(namespaceRegistration('order-item')).toEqual({
      import: "import orderItem from './order-item/index.js'",
      key: "  'order-item': orderItem,",
    })
  })
})

describe('renderMessageTree', () => {
  it('escapes a quote inside a message', () => {
    expect(
      renderMessageTree({
        title: "Can't sign in",
      }),
    ).toBe("{\n  title: 'Can\\'t sign in',\n}")
  })
})

describe('generateApiI18nFiles', () => {
  it('lists the locales and holds no text', () => {
    const files = generateApiI18nFiles({
      baseLocale: 'en',
      locales: [
        'en',
        'pt-br',
      ],
    })

    expect(Object.keys(files)).toEqual([
      'src/i18n/index.ts',
    ])
    expect(files['src/i18n/index.ts']).toContain(
      "export const baseLocale = 'en'",
    )
    expect(files['src/i18n/index.ts']).toContain("  'pt-br': {},")
  })
})

describe('generateWorkersI18nFiles', () => {
  const files = generateWorkersI18nFiles({
    baseLocale: 'en',
    features: DEFAULT_FEATURES,
    locales: [
      'en',
      'pt-br',
    ],
  })

  /** The workers translate only what they send to a person: what IAM emails. */
  it('holds the words of what IAM emails, the base as the contract', () => {
    expect(files['src/i18n/en/iam/index.ts']).toContain(
      "subject: 'You are invited to {organization}',",
    )
    expect(files['src/i18n/pt-br/iam/index.ts']).toContain(
      'satisfies LocaleMessages<typeof en>',
    )
    expect(files['src/i18n/en/index.ts']).toContain(
      "import iam from './iam/index.js'",
    )
  })

  it('bundles every locale and registers the messages with nestjs-i18n', () => {
    expect(files['src/i18n/index.ts']).toContain("'pt-br': ptBr,")
    expect(files['src/i18n/nestjs-i18n.d.ts']).toContain(
      "declare module '@turystack/nestjs-i18n'",
    )
    // gate:messages-match-base checks each locale against the base (TST-14).
    expect(files).not.toHaveProperty([
      'src/i18n/messages.test.ts',
    ])
  })
})

/**
 * The management screens' words, in every language the CLI writes: a leaf
 * missing one would compile in the base locale and show a blank in another.
 */
describe('the management screens’ copy', () => {
  function leaves(
    tree: CopyTree,
    path = '',
  ): [
    string,
    Copy,
  ][] {
    return Object.entries(tree).flatMap(([key, value]) =>
      typeof value.en === 'string'
        ? [
            [
              `${path}${key}`,
              value as Copy,
            ] as [
              string,
              Copy,
            ],
          ]
        : leaves(value as CopyTree, `${path}${key}.`),
    )
  }

  it.each([
    [
      'auth',
      'auth',
    ],
    [
      'audience',
      'console',
    ],
    [
      'audience',
      'backoffice',
    ],
  ] as const)('%s %s says everything in every locale', (kind, audience) => {
    for (const [path, copy] of [
      ...leaves(iamScreensCopy(kind, audience)),
      ...leaves(navigationCopy(audience)),
    ]) {
      for (const locale of ALL_LOCALES) {
        expect(copy[locale]?.trim(), `${path} (${locale})`).toBeTruthy()
      }
    }
  })

  it.each([
    [
      'auth',
      'auth',
    ],
    [
      'audience',
      'backoffice',
    ],
  ] as const)(
    '%s %s says everything in every locale where there is no company',
    (kind, audience) => {
      const people = featuresOf({
        tenancy: 'users',
      })

      for (const [path, copy] of [
        ...leaves(
          copyFor(iamScreensCopy(kind, audience, people), people) as CopyTree,
        ),
        ...leaves(navigationCopy(audience, people)),
      ]) {
        for (const locale of ALL_LOCALES) {
          expect(copy[locale]?.trim(), `${path} (${locale})`).toBeTruthy()
          expect(copy[locale], `${path} (${locale})`).not.toMatch(
            /organi[sz]|unternehmen/iu,
          )
        }
      }
    },
  )

  it('gives an audience added later no management copy: its home and its account alone', () => {
    expect(Object.keys(iamScreensCopy('audience', 'checkout')).sort()).toEqual([
      'account',
      'home',
    ])
    expect(
      Object.keys(
        (
          navigationCopy('checkout') as {
            nav: Record<string, unknown>
          }
        ).nav,
      ).sort(),
    ).toEqual([
      'collapse',
      'expand',
      'home',
    ])
  })

  it('words the code a member above your role answers with', () => {
    const messages = generateWebI18nFiles({
      audience: 'console',
      baseLocale: 'en',
      domains: [],
      kind: 'audience',
      locales: ALL_LOCALES,
    })

    for (const locale of ALL_LOCALES) {
      expect(messages[`src/i18n/${locale}/iam/index.ts`]).toContain(
        'role_above_yours',
      )
    }
  })
})

/** Every message the CLI writes in one locale, by where a project reads it. */
function everyMessage(locale: SupportedLocale): Map<string, string> {
  const found = new Map<string, string>()
  const sources: Record<string, string> = {
    'oauth-clients': `export default ${renderMessageTree(signInScreenMessages(locale))}`,
  }
  const add = (name: string, files: Record<string, string>) => {
    for (const [path, source] of Object.entries(files)) {
      const isNamespace = path.startsWith(`src/i18n/${locale}/`)

      if (isNamespace) {
        sources[`${name} ${path.slice(`src/i18n/${locale}/`.length)}`] = source
      }
    }
  }

  add(
    'workers',
    generateWorkersI18nFiles({
      baseLocale: 'en',
      features: DEFAULT_FEATURES,
      locales: ALL_LOCALES,
    }),
  )
  add(
    'auth',
    web('auth', undefined, [
      'billing',
    ]),
  )

  for (const audience of [
    'console',
    'backoffice',
    'checkout',
  ]) {
    add(
      audience,
      generateWebI18nFiles({
        audience,
        baseLocale: 'en',
        domains: [
          'billing',
        ],
        kind: 'audience',
        locales: ALL_LOCALES,
      }),
    )
  }

  for (const [name, source] of Object.entries(sources)) {
    for (const [key, text] of leaves(source)) {
      found.set(`${name} ${key}`, text)
    }
  }

  return found
}

/**
 * What a message takes, in no particular order: each argument with its type
 * and, for a plural, its branches (`count, plural: =0 one other`), what each
 * branch takes, and the rich-text tags.
 */
function messageArguments(text: string): string[] {
  const found = new Set<string>(
    [
      ...text.matchAll(/<\/?[a-z]+>/gu),
    ].map((match) => match[0]),
  )
  let at = 0

  // The text up to the brace that closes the one just opened.
  function block(): string {
    const start = at

    for (let depth = 1; at < text.length; at++) {
      if (text[at] === '{') {
        depth++
      } else if (text[at] === '}') {
        depth--
      }

      if (depth === 0) {
        return text.slice(start, at++)
      }
    }

    throw new Error(`A brace is never closed: ${text}`)
  }

  while (at < text.length) {
    const character = text[at++]

    if (character === '}') {
      throw new Error(`A brace closes nothing: ${text}`)
    }

    if (character !== '{') {
      continue
    }

    const inside = block()
    const choice = /^(\w+), (plural|select), ([\s\S]+)$/u.exec(inside)

    if (!choice) {
      found.add(inside)
      continue
    }

    const branches = [
      ...(choice[3] ?? '').matchAll(
        /(=\d+|\w+) \{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/gu,
      ),
    ]

    found.add(
      `${choice[1]}, ${choice[2]}: ${branches
        .map((branch) => `${branch[1]}${branch[2]?.includes('#') ? '#' : ''}`)
        .sort()
        .join(' ')}`,
    )

    for (const branch of branches) {
      for (const argument of messageArguments(branch[2] ?? '')) {
        found.add(argument)
      }
    }
  }

  return [
    ...found,
  ].sort()
}

describe('the messages of every locale', () => {
  const english = everyMessage('en')

  it.each(TRANSLATIONS)(
    'take the same arguments in %s as in English, and none is empty',
    (locale) => {
      const translated = everyMessage(locale)

      expect(english.size).toBeGreaterThan(600)
      expect([
        ...translated.keys(),
      ]).toEqual([
        ...english.keys(),
      ])

      const different = [
        ...english,
      ].flatMap(([key, text]) => {
        const words = translated.get(key) ?? ''
        const isEmpty = words.trim() === '' || text.trim() === ''
        const sameArguments =
          messageArguments(words).join('|') === messageArguments(text).join('|')
        // ICU reads an apostrophe before a brace or a tag as an escape: the
        // argument would be printed as it is written.
        const isEscaped = /'[{}<#|]/u.test(words)

        return isEmpty || !sameArguments || isEscaped
          ? [
              `${key}: ${words}`,
            ]
          : []
      })

      expect(different).toEqual([])
    },
  )

  it('reads the arguments, the branches and the tags of a message', () => {
    expect(
      messageArguments(
        '{count, plural, =0 {None} one {# of {name}} other {# of {name}}} <strong>{email}</strong>',
      ),
    ).toEqual([
      '</strong>',
      '<strong>',
      'count, plural: =0 one# other#',
      'email',
      'name',
    ])
    expect(() => messageArguments('Hello {name')).toThrow('never closed')
  })
})

describe('the e-mails of data of people alone', () => {
  it('invite to the team, naming no organization, in every language', () => {
    const files = generateWorkersI18nFiles({
      baseLocale: 'en',
      features: featuresOf({
        tenancy: 'users',
      }),
      locales: ALL_LOCALES,
    })
    const emails = ALL_LOCALES.map(
      (locale) => files[`src/i18n/${locale}/iam/index.ts`] ?? '',
    )

    for (const email of emails) {
      expect(email).toContain('invitation')
      expect(email).not.toContain('{organization}')
    }
  })
})
