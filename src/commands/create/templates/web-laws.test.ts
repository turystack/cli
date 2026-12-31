import { describe, expect, it } from 'vitest'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import {
  DEFAULT_FEATURES,
  type Features,
  featuresOf,
} from '../questions/features.js'
import { generateBlueprintFiles } from './blueprint.js'
import {
  BRAND_ASSETS,
  BRAND_MARK,
  BRAND_PUBLIC_DIRECTORY,
  generateBrandFiles,
} from './brand.js'
import type { CopyTree } from './i18n.js'
import { iamRouteContractSources } from './iam/api-sources.js'
import { iamDomainSources } from './iam/sources.js'
import { generateOAuthClientsFiles } from './oauth-clients.js'
import { generateWebFiles, type WebTemplateContext } from './web.js'
import {
  BACKOFFICE_COPY,
  CONSOLE_COPY,
  PERMISSION_GROUPS_COPY,
  SHIPPED_PERMISSIONS_COPY,
  SHIPPED_ROLES_COPY,
  shippedPermissionKeysOf,
  shippedRoleKeysOf,
} from './web-iam-copy.js'
import { railOf } from './web-screens.js'
import { generateWebUiFiles } from './web-ui.js'
import { generateWebUiSourceFiles } from './web-ui-sources.js'

/**
 * The laws every generated front obeys, read off the files the CLI writes for
 * the four apps and the two React packages — one pass, so a template that
 * breaks one fails here whichever app it lands in.
 */

const LOCALES = [
  'pt-br',
  'en',
] as const

const APPS = [
  'auth',
  'console',
  'backoffice',
] as const

/** The project with the most screens: the laws read it whole. */
const WITH_WORKSPACES = featuresOf({
  invite_scope: 'workspaces',
  sign_in: [
    'password',
    'google',
    'apple',
    'facebook',
    'microsoft',
    'email_code',
  ],
  tenancy: 'workspaces',
})

const iamDomain = iamDomainSources('@acme', WITH_WORKSPACES)

function app(name: string, features: Features): GeneratedFiles {
  const kind: WebTemplateContext['kind'] = name === 'auth' ? 'auth' : 'audience'

  return generateWebFiles({
    apiBaseUrl: 'http://localhost:3000',
    audience: name,
    baseLocale: 'pt-br',
    dependencies: {},
    devDependencies: {},
    // A domain's namespace, as \`add domain\` writes it into every app.
    domains: [
      'order',
    ],
    features,
    kind,
    locales: LOCALES,
    name,
    project: 'acme',
    scope: '@acme',
  })
}

function frontsOf(
  features: Features,
  names: readonly string[] = APPS,
): Record<string, GeneratedFiles> {
  return Object.fromEntries(
    names.map((name) => [
      `apps/${name}`,
      app(name, features),
    ]),
  )
}

function webUiOf(features: Features): GeneratedFiles {
  return generateWebUiFiles({
    dependencies: {},
    devDependencies: {},
    peerDependencies: {},
    project: 'acme',
    sources: generateWebUiSourceFiles({
      baseLocale: 'pt-br',
      features,
      locales: LOCALES,
      scope: '@acme',
    }),
  })
}

const apps = frontsOf(WITH_WORKSPACES)

const packages: Record<string, GeneratedFiles> = {
  'packages/oauth-clients': generateOAuthClientsFiles({
    baseLocale: 'en',
    clients: [
      {
        callbackPath: '/callback',
        name: 'console',
        organizationKind: 'customer',
        signInLayout: 'split',
      },
    ],
    dependencies: {},
    devDependencies: {},
    features: DEFAULT_FEATURES,
    locales: [
      'en',
    ],
    scope: '@acme',
  }),
  'packages/web-ui': webUiOf(WITH_WORKSPACES),
}

const everything: Record<string, GeneratedFiles> = {
  ...apps,
  ...packages,
}

/** The default project: its companies have no workspaces. */
const withoutWorkspaces: Record<string, GeneratedFiles> = {
  ...frontsOf(DEFAULT_FEATURES),
  'packages/web-ui': webUiOf(DEFAULT_FEATURES),
}

const PEOPLE = featuresOf({
  tenancy: 'users',
})

/** Every contact a person may have, each proved: the e-mail in the profile, the phone at the sign-up. */
const BOTH_CONTACTS = featuresOf({
  contact: 'both',
  email_code: 'later',
  phone_code: 'before',
})

const PHONE_ONLY = featuresOf({
  contact: 'phone',
  other_contact: 'none',
})

/** No password: a provider alone, or a code alone. */
const PROVIDER_ONLY = featuresOf({
  sign_in: [
    'google',
  ],
})

const CODE_ONLY = featuresOf({
  contact: 'phone',
  phone_code: 'before',
  sign_in: [
    'phone_code',
  ],
})

const otherAccounts = [
  BOTH_CONTACTS,
  PHONE_ONLY,
  PROVIDER_ONLY,
  CODE_ONLY,
].map(
  (features): Record<string, GeneratedFiles> => ({
    ...frontsOf(features),
    'packages/web-ui': webUiOf(features),
  }),
)

/** The project with people only: a backoffice of its own. */
const withoutCompany: Record<string, GeneratedFiles> = {
  ...frontsOf(PEOPLE, [
    'auth',
    'backoffice',
  ]),
  'packages/web-ui': webUiOf(PEOPLE),
}

function entriesOf(fronts: Record<string, GeneratedFiles>): [
  string,
  string,
][] {
  return Object.entries(fronts).flatMap(([root, generated]) =>
    Object.entries(generated).map(
      ([path, source]) =>
        [
          `${root}/${path}`,
          source,
        ] as [
          string,
          string,
        ],
    ),
  )
}

/**
 * Every generated file of every front, by its path in the repository: a file
 * the default project, or the one with people only, gets with other words is
 * read again as it is there.
 */
function files(): [
  string,
  string,
][] {
  const written = entriesOf(everything)
  const sources = new Map(written)

  return [
    ...written,
    ...[
      withoutWorkspaces,
      withoutCompany,
      ...otherAccounts,
    ].flatMap((fronts) =>
      entriesOf(fronts).filter(
        ([path, source]) => sources.get(path) !== source,
      ),
    ),
  ]
}

/** Source code with comments and string contents blanked: code, not words. */
function code(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//gu, (match) => match.replace(/[^\n]/gu, ' '))
    .replace(/(?<!:)\/\/[^\n]*/gu, (match) => ' '.repeat(match.length))
}

const isSource = (path: string) => /\.(?:ts|tsx)$/u.test(path)
const isTest = (path: string) => /\.test\.tsx?$/u.test(path)

describe('where things live (items 6, 21)', () => {
  it('has no src/api in any front: the SDK client is the library’s', () => {
    expect(
      files()
        .map(([path]) => path)
        .filter((path) => /\/src\/api\//u.test(path)),
    ).toEqual([])
  })

  it('keeps a feature root to its folders, with a barrel in a package alone', () => {
    expect(
      files()
        .map(([path]) => path)
        .filter((path) => {
          const atFeatureRoot = /\/src\/features\/[^/]+\/[^/]+$/u.test(path)
          const allowed =
            path.endsWith('/.gitkeep') ||
            /^packages\/.+\/index\.ts$/u.test(path)

          return atFeatureRoot && !allowed
        }),
    ).toEqual([])
  })

  it('has no barrel in an app, an added audience included: only the languages and the routes keep an index', () => {
    const barrels = Object.entries({
      ...apps,
      'apps/partner': app('partner', WITH_WORKSPACES),
    }).flatMap(([root, generated]) =>
      Object.keys(generated)
        .filter((path) => /^src\/.*index\.tsx?$/u.test(path))
        .filter((path) => !/^src\/(?:i18n|routes)\//u.test(path))
        .map((path) => `${root}/${path}`),
    )

    expect(barrels).toEqual([])
  })

  it('points every import of an app at a file it ships', () => {
    const found = Object.entries({
      ...apps,
      'apps/partner': app('partner', WITH_WORKSPACES),
    }).flatMap(([root, generated]) =>
      Object.entries(generated).flatMap(([path, source]) =>
        [
          ...source.matchAll(/(?:from|import\(?|mock\()\s*'@\/([^']+)'/gu),
        ]
          .map((match) => match[1] ?? '')
          // Written by the SDK's generator and by the router, on the machine of the project.
          .filter((target) => !/^(?:~sdk\/|routeTree\.gen)/u.test(target))
          .filter(
            (target) =>
              ![
                '',
                '.ts',
                '.tsx',
              ].some(
                (extension) =>
                  generated[`src/${target}${extension}`] !== undefined,
              ),
          )
          .map((target) => `${root}/${path}: ${target}`),
      ),
    )

    expect(found).toEqual([])
  })

  it('lets a bundler drop what an app does not use of a package', () => {
    for (const [root, generated] of Object.entries(packages)) {
      const manifest = JSON.parse(generated['package.json'] ?? '{}')

      expect(manifest.sideEffects, root).toBe(false)
    }
  })

  it('has no src/test folder: helpers live in src/support/test', () => {
    expect(
      files()
        .map(([path]) => path)
        .filter((path) => /\/src\/test\//u.test(path)),
    ).toEqual([])
  })

  it.each(Object.keys(everything))(
    'keeps the config files of %s at its root',
    (root) => {
      const paths = Object.keys(everything[root] ?? {})

      expect(
        paths.filter((path) => {
          const isConfiguration =
            /(?:^|\/)[^/]+\.(?:config|setup|global)\.[cm]?[jt]sx?$/u.test(path)

          if (!isConfiguration) {
            return false
          }

          return path.includes('/')
        }),
      ).toEqual([])
      expect(paths).toContain('vitest.setup.ts')
      expect(everything[root]?.['vitest.config.ts']).toContain(
        "'./vitest.setup.ts'",
      )
    },
  )
})

describe('a screen is composed by its route (item 18)', () => {
  it('has no *-screen component in any feature', () => {
    expect(
      files()
        .map(([path]) => path)
        .filter((path) =>
          /\/features\/[^/]+\/components\/[^/]*-screen\//u.test(path),
        ),
    ).toEqual([])
  })
})

describe('props are declared in {component}.types.ts (item 15)', () => {
  it('declares no *Props type outside a .types.ts file', () => {
    const found = files()
      .filter(([path]) => {
        const source = isSource(path)

        if (!source) {
          return false
        }

        const test = isTest(path)

        if (test) {
          return false
        }

        const typesFile = path.endsWith('.types.ts')

        if (typesFile) {
          return false
        }

        const generated = path.includes('/~sdk/')

        return !generated
      })
      .flatMap(([path, source]) =>
        [
          ...code(source).matchAll(
            /(?:^|\n)\s*(?:export\s+)?(?:type|interface)\s+(\w*Props)\b/gu,
          ),
        ].map((match) => `${path}: ${match[1]}`),
      )

    expect(found).toEqual([])
  })

  it('writes no form schema by hand in a feature component: it is the SDK’s', () => {
    const found = files()
      .filter(([path]) => {
        const isFeatureComponent =
          /\/(?:src\/features|src\/user-[^/]+|src\/application-[^/]+)\//u.test(
            path,
          )

        if (!isFeatureComponent) {
          return false
        }

        const isComponentFile = path.endsWith('.tsx')

        if (!isComponentFile) {
          return false
        }

        const test = isTest(path)

        return !test
      })
      .filter(([, source]) => /\bz\.object\(/u.test(code(source)))
      .map(([path]) => path)

    expect(found).toEqual([])
  })
})

/** The field components of React UI that take what a person types or picks. */
const FIELD_OPENING =
  /<(Input|PasswordInput|Select|Textarea|OTPInput|TimeInput|NumberInput|PhoneInput|DateInput|DateTimeInput|DateRangeInput|MaskInput|TagsInput|CurrencyInput|DocumentInput|Search)\b/gu

/**
 * The attributes of the JSX tag that opens at \`start\`, up to the \`>\` that
 * closes it — a \`>\` inside \`{…}\` (an icon passed as a prop) does not.
 */
function tagAt(source: string, start: number): string {
  let depth = 0

  for (let index = start; index < source.length; index += 1) {
    const character = source[index]

    if (character === '{') {
      depth += 1
    } else if (character === '}') {
      depth -= 1
    } else if (character === '>' && depth === 0) {
      return source.slice(start, index)
    }
  }

  return source.slice(start)
}

describe('every field shows an example of what it takes (item 12)', () => {
  it('gives every field a placeholder', () => {
    const found = files()
      .filter(([path]) => {
        const isComponentFile = path.endsWith('.tsx')

        if (!isComponentFile) {
          return false
        }

        const test = isTest(path)

        return !test
      })
      .flatMap(([path, source]) =>
        [
          ...source.matchAll(FIELD_OPENING),
        ]
          .filter(
            (match) => !/\bplaceholder=/u.test(tagAt(source, match.index)),
          )
          .map((match) => `${path}: <${match[1]}>`),
      )

    expect(found).toEqual([])
  })
})

describe('the shell of every front (items 7, 13)', () => {
  it.each([
    [
      'auth',
      'Auth',
    ],
    [
      'console',
      'Console',
    ],
    [
      'backoffice',
      'Backoffice',
    ],
  ])(
    'titles the %s document by the brand, the app in Title Case (ARC-TOP-11)',
    (name, title) => {
      const app = apps[`apps/${name}`] ?? {}

      expect(app['index.html']).not.toContain('<title>')
      expect(app['vite.config.ts']).toContain(
        "import brandData from '@acme/brand/brand.json' with { type: 'json' }",
      )
      expect(app['vite.config.ts']).toContain(
        `children: \`\${brandData.name} · \${app}\`,`,
      )
      expect(app['vite.config.ts']).toContain(`brandTitle('${title}'),`)
    },
  )

  it.each(APPS)(
    'tells the Design frame each page %s lands on, in development only',
    (name) => {
      const router = apps[`apps/${name}`]?.['src/router.tsx'] ?? ''

      expect(router).toContain(
        'const framedInDevelopment = import.meta.env.DEV && window.parent !== window',
      )
      expect(router).toContain('announceDesignPage(router)')
    },
  )

  it('announces the page from one place, the shared package', () => {
    const announce =
      packages['packages/web-ui']?.[
        'src/support/design-page/announce-design-page.ts'
      ] ?? ''

    expect(announce).toContain("router.subscribe('onResolved', () => {")
    expect(announce).toContain("type: 'turystack:design-page',")
    expect(announce).toContain('url: location.href,')
  })

  it.each(APPS)(
    'keeps the path in the Referer the Design reads, in the %s dev server',
    (name) => {
      expect(apps[`apps/${name}`]?.['vite.config.ts']).toMatch(
        /server: \{\s*headers: \{\s*'Referrer-Policy': 'no-referrer-when-downgrade',/u,
      )
    },
  )

  it.each(APPS)(
    'configures the SDK client of %s once, from the app entry',
    (name) => {
      const files = apps[`apps/${name}`] ?? {}

      expect(files['react-query-sdk.config.ts']).toContain(
        `input: '../api/openapi/${name}.json',`,
      )
      expect(files['src/main.tsx']).toContain('configureClient({')
      expect(files['src/main.tsx']).toContain(
        'locale: () => document.documentElement.lang,',
      )
      expect(files['src/styles.css']).toContain("@import '@acme/theme/web';")
    },
  )
})

/** The abbreviations item 20 rules out, as a declared name. */
const ABBREVIATED =
  /\b(?:const|let|var|function)\s+(ctx|req|res|msg|cfg|err|opts|props|e|i|tx|btn|el|evt|val|idx|tmp)\b|\bcatch\s*\(\s*(e|err)\s*\)|\(\s*(e|err|evt|props|ctx|opts|i|idx)\s*(?:[:,)])/gu

describe('nothing is abbreviated (item 20)', () => {
  it('declares no abbreviated name in the generated source', () => {
    const found = files()
      .filter(([path]) => {
        const source = isSource(path)

        if (!source) {
          return false
        }

        const generated = path.includes('/~sdk/')

        return !generated
      })
      .flatMap(([path, source]) =>
        [
          ...code(source).matchAll(ABBREVIATED),
        ].map((match) => `${path}: ${match[1] ?? match[2] ?? match[3] ?? ''}`),
      )

    expect(found).toEqual([])
  })
})

/**
 * Item 14, as \`no-duplicate-across-apps\` reads it: a module of three lines
 * or more written byte for byte into two apps belongs to its owner. What the
 * gate leaves to each app (entry, router, root route, stylesheet), and what
 * can only be the app's own — its routes and the wiring of its own messages —
 * is listed; anything else fails here.
 */
const PER_APP = new Map<string, string>([
  [
    'src/main.tsx',
    'each app’s entry point (the gate exempts it)',
  ],
  [
    'src/router.tsx',
    'each app’s router (the gate exempts it)',
  ],
  [
    'src/styles.css',
    'each app’s stylesheet (the gate exempts it)',
  ],
  [
    'src/i18n/index.ts',
    'the catalog of the app’s own messages: loads its own locale folders',
  ],
])

/** A route is read from its app's own tree: it cannot live in a package. */
const isRoute = (path: string) => path.startsWith('src/routes/')

/**
 * The app's own catalogue: a locale's barrel, and every file of a namespace
 * folder (`src/i18n/<locale>/<namespace>/`) — its barrel and its messages.
 * `add domain` writes one namespace into every app, and each app translates
 * it as its own. The gate's `APP_ENTRYPOINT` exempts the same files.
 */
const isLocaleCatalogue = (path: string) =>
  /^src\/i18n\/[^/]+\/(?:index\.ts|[^/]+\/.+\.ts)$/u.test(path)

/** The gate judges a module of three non-blank lines or more. */
/** A barrel — re-exports alone — points at a feature; the gate does not judge it. */
const RE_EXPORT =
  /^export\s+(?:type\s+)?(?:\*|\{[^}]*\})(?:\s+as\s+\w+)?\s+from\s+['"][^'"]+['"];?$/u

const isSubstantial = (source: string) => {
  const lines = source.split('\n').filter((line) => line.trim() !== '')
  const barrel = lines.every((line) => RE_EXPORT.test(line.trim()))

  return lines.length >= 3 && !barrel
}

describe('no module is copied between apps (item 14)', () => {
  it('writes no source file byte for byte into two apps, beyond the per-app list', () => {
    const owners = new Map<string, string[]>()

    for (const [root, generated] of Object.entries(apps)) {
      for (const [path, source] of Object.entries(generated)) {
        const inSource = path.startsWith('src/')

        if (!inSource) {
          continue
        }

        const declaration = path.endsWith('.d.ts')

        if (declaration) {
          continue
        }

        const generated = path.includes('/~sdk/')

        if (generated) {
          continue
        }

        const substantial = isSubstantial(source)

        if (!substantial) {
          continue
        }

        const perApp = PER_APP.has(path)

        if (perApp) {
          continue
        }

        const bindsOwnSdk = /['"]@\/~sdk(?:\/[^'"]*)?['"]/u.test(source)

        if (bindsOwnSdk) {
          continue
        }

        const route = isRoute(path)

        if (route) {
          continue
        }

        const localeCatalogue = isLocaleCatalogue(path)

        if (localeCatalogue) {
          continue
        }

        const key = `${path}\n${source}`

        owners.set(key, [
          ...(owners.get(key) ?? []),
          root,
        ])
      }
    }

    expect(
      [
        ...owners,
      ]
        .filter(([, roots]) => roots.length > 1)
        .map(([key, roots]) => `${key.split('\n')[0]} (${roots.join(', ')})`),
    ).toEqual([])
  })
})

/**
 * Roadmap 31, items 10, 11, 17 and B: what the gates `no-law-id-in-code`,
 * `constants-file`, `route-no-unit-test`, `route-e2e`, `render-smoke`,
 * `business-file-tested` and `section-spacing` read in a generated project,
 * read here off the files the CLI writes — so a template that breaks one
 * fails before a project is generated.
 */
const LAW_ID = /(?<![\w-])([A-Z]{2,5})(?:-([A-Z]{2,5}))?-(L?\d{1,3})(?![\w-])/gu

const NOT_LAW_PREFIXES = new Set([
  'AES',
  'HTTP',
  'ISO',
  'RFC',
  'SHA',
  'TLS',
  'UTF',
])

/** Every comment of a source, with its offset: line, block and JSX. */
function commentsOf(source: string): {
  at: number
  text: string
}[] {
  const blanked = source.replace(/(['"`])(?:\\.|(?!\1)[^\\\n])*\1/gu, (match) =>
    match.replace(/[^\n]/gu, ' '),
  )

  return [
    ...blanked.matchAll(/\/\*[\s\S]*?\*\/|(?<![:'"\w])\/\/[^\n]*/gu),
  ].map((match) => ({
    at: match.index,
    text: source.slice(match.index, match.index + match[0].length),
  }))
}

function projectSources(): [
  string,
  string,
][] {
  return files().filter(([path]) => {
    const source = isSource(path)
    const generated = path.includes('/~sdk/') || path.endsWith('.gen.ts')

    return source && !generated
  })
}

describe('the code reads as roadmap 31 asks (items 10, 11, 17, B)', () => {
  it('cites no law id in a comment', () => {
    const found = projectSources().flatMap(([path, source]) =>
      commentsOf(source).flatMap((comment) =>
        [
          ...comment.text.matchAll(LAW_ID),
        ]
          .filter((match) => {
            const prefix = match[1] ?? ''

            return !NOT_LAW_PREFIXES.has(prefix) && match[2] !== 'AC'
          })
          .map((match) => `${path}: ${match[0]}`),
      ),
    )

    expect(found).toEqual([])
  })

  it('writes no doc comment, and no comment of more than one line, in a feature or a route', () => {
    const found = projectSources()
      .filter(([path]) => {
        const plain = /^apps\/[^/]+\/src\/(?:features|routes)\//u.test(path)

        return plain && !isTest(path)
      })
      .flatMap(([path, source]) => {
        const comments = commentsOf(source).filter(
          (comment) =>
            !/^\/\/\s*(?:biome-ignore|@ts-|turystack-proof:)/u.test(
              comment.text,
            ),
        )

        return comments
          .filter((comment, index) => {
            const block = comment.text.startsWith('/*')
            const doc = comment.text.startsWith('/**')
            const multiline = block && comment.text.includes('\n')
            const previous = comments[index - 1]
            const continues =
              previous !== undefined &&
              !block &&
              previous.text.startsWith('//') &&
              /^[ \t]*\n[ \t]*$/u.test(
                source.slice(previous.at + previous.text.length, comment.at),
              )

            return doc || multiline || continues
          })
          .map((comment) => `${path}: ${comment.text.split('\n')[0]}`)
      })

    expect(found).toEqual([])
  })

  it('declares every UPPER_SNAKE constant in a *.constants.ts', () => {
    const found = projectSources()
      .filter(([path]) => {
        const inSource = /^(?:apps|packages)\/[^/]+\/src\//u.test(path)
        const named = /\.(?:constants|enums|contract)\.tsx?$/u.test(path)

        return inSource && !named && !isTest(path)
      })
      .flatMap(([path, source]) =>
        [
          ...code(source).matchAll(
            /(?:^|\n)[ \t]*export\s+const\s+([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*)\s*[:=]/gu,
          ),
        ].map((match) => `${path}: ${match[1]}`),
      )

    expect(found).toEqual([])
  })

  it('puts no test under src/routes: a page is proved by its E2E', () => {
    expect(
      files()
        .map(([path]) => path)
        .filter((path) => /\/src\/routes\/.+\.test\.tsx?$/u.test(path)),
    ).toEqual([])
  })

  it('gives every component a render test beside it', () => {
    const paths = new Set(files().map(([path]) => path))
    const found = [
      ...paths,
    ].filter((path) => {
      const component =
        /^(?:apps\/[^/]+\/src\/(?:features|ui|layouts)\/|packages\/web-ui\/src\/).+\.tsx$/u.test(
          path,
        )
      const companion =
        /\.(?:test|spec|stories|types|styles|context)\.tsx$/u.test(path) ||
        /(?:^|\/)index\.tsx$/u.test(path)

      return (
        component &&
        !companion &&
        !paths.has(path.replace(/\.tsx$/u, '.test.tsx'))
      )
    })

    expect(found).toEqual([])
  })

  it('gives every business file a test of its own', () => {
    const paths = new Set(files().map(([path]) => path))
    const found = [
      ...paths,
    ].filter((path) => {
      const business =
        /^apps\/[^/]+\/src\/(?:features|ui|hooks|support)\/.+\.tsx?$/u.test(
          path,
        ) || /^packages\/(?:web-ui|oauth-clients)\/src\/.+\.tsx?$/u.test(path)
      const notBusiness =
        /\.(?:test|spec|d|mock|types|schema|schemas|contract|constants|enums|config|gen)\.tsx?$/u.test(
          path,
        ) ||
        /(?:^|\/)index\.tsx?$/u.test(path) ||
        /\/src\/(?:support\/test|e2e|i18n|~sdk|routes)\//u.test(path) ||
        /\/src\/main\.tsx?$/u.test(path)

      if (!business || notBusiness) {
        return false
      }

      const stem = path.replace(/\.tsx?$/u, '')

      return ![
        `${stem}.test.ts`,
        `${stem}.test.tsx`,
      ].some((test) => paths.has(test))
    })

    expect(found).toEqual([])
  })
})

/**
 * The owner's decisions of roadmap 33 (ux-pattern-skill, "Decisões da pessoa
 * dona"), read off every generated front so a template that drifts back to
 * the reference fails here.
 */
describe('the owner decisions of roadmap 33 (items 6–19)', () => {
  const sources = () =>
    files().filter(([path]) => isSource(path) && !isTest(path))

  // Item 13: a row menu is the shared ActionMenu, named "Options for …", an icon on every item.
  it('gives every action menu the "Options" name and an icon per item', () => {
    const found: string[] = []

    for (const [path, source] of sources()) {
      if (
        /<DropdownMenu\.Item\b/u.test(source) &&
        path.includes('/features/')
      ) {
        found.push(`${path}: a hand-built row menu; use ActionMenu`)
      }

      if (!source.includes('<ActionMenu')) {
        continue
      }

      if (!source.includes("ariaLabel={tApp('optionsOf'")) {
        found.push(`${path}: ActionMenu without the optionsOf name`)
      }

      const items = source.match(/\bonSelect: /gu)?.length ?? 0
      const icons = source.match(/\bleftSection: </gu)?.length ?? 0

      if (items !== icons) {
        found.push(`${path}: ${items} items, ${icons} icons`)
      }
    }

    expect(found).toEqual([])
  })

  // Item 12: a write that is not a form's submit goes through a confirmation.
  it('confirms every write a menu or a button starts, outside a form', () => {
    const found: string[] = []

    for (const [path, source] of sources()) {
      const isFeature = /\/features\/[^/]+\/components\//u.test(path)
      const isForm = /-(?:form|dialog|sheet|setting|verification)\.tsx$/u.test(
        path,
      )

      if (!isFeature || isForm || !path.endsWith('.tsx')) {
        continue
      }

      const writes =
        /\.fetch\(/u.test(source) ||
        /\bon(?:EndSession|RevokeSession|RevokeOtherSessions)\(/u.test(source)
      const confirms =
        /<(?:Confirm|ActionImpact)\b|RemovalDialog|Deletion\b/u.test(source)

      if (writes && !confirms) {
        found.push(path)
      }
    }

    expect(found).toEqual([])
  })

  // Item 15: every list toolbar keeps the search open, says what it searches, and has filters.
  it('gives every list the shared toolbar: "Search by …" and at least one filter', () => {
    const found: string[] = []

    for (const [path, source] of sources()) {
      if (!path.endsWith('-toolbar.tsx') || !path.includes('/features/')) {
        continue
      }

      // Two lists of one team: each names its words to the shared one.
      const teamList = source.includes('<MemberListToolbar')

      if (teamList) {
        continue
      }

      if (!source.includes('<ApplicationListToolbar')) {
        found.push(`${path}: not the shared toolbar`)
      }

      if (!/<(?:\w*FilterChip)\b/u.test(source)) {
        found.push(`${path}: no filter`)
      }
    }

    const placeholders = (tree: CopyTree): string[] =>
      Object.entries(tree).flatMap(([key, value]) => {
        if (key === 'searchPlaceholder') {
          return Object.values(value as Record<string, string>)
        }

        return typeof value === 'object' && !('en' in value)
          ? placeholders(value as CopyTree)
          : []
      })

    for (const text of [
      ...placeholders(CONSOLE_COPY),
      ...placeholders(BACKOFFICE_COPY),
    ]) {
      if (
        !/^(?:(?:Search by|Buscar por|Pesquise por|Rechercher par|Cerca per) |Nach .+ suchen$)/u.test(
          text,
        )
      ) {
        found.push(`placeholder "${text}"`)
      }
    }

    expect(found).toEqual([])
  })

  // Items 16, 17 and 28 (owner, 2026-11-29 and 2026-12-01): no profile form open, no field edited in place; a changeable row's Change opens its own dialog, a read-only row has no action at all.
  it('opens no profile form: every changeable row has a Change that opens its dialog; read-only rows have none', () => {
    const ui = everything['packages/web-ui'] ?? {}
    const account = 'src/features/account/components'
    const card = ui[`${account}/user-details-card/user-details-card.tsx`] ?? ''
    const changeable = {
      'user-email-setting':
        ui[`${account}/user-email-setting/user-email-setting.tsx`] ?? '',
      'user-name-setting':
        ui[`${account}/user-name-setting/user-name-setting.tsx`] ?? '',
    }
    const found: string[] = []

    for (const [path, source] of Object.entries(ui)) {
      if (
        path.includes('/features/account/') &&
        /<EditableText\b/u.test(source)
      ) {
        found.push(`${path}: a field edited in place`)
      }
    }

    if (
      /<DescriptionList\b|type="submit"|disabledReason|<Button\b/u.test(card)
    ) {
      found.push(
        'user-details-card: a form, a bare list, or an action of its own',
      )
    }

    if (
      !/<UserNameSetting\b/u.test(card) ||
      !/<UserEmailSetting\b/u.test(card) ||
      !/<UserDetailsReadOnlyRow\b/u.test(card)
    ) {
      found.push('user-details-card: a row that is not a setting row')
    }

    const readOnlyRow =
      /function UserDetailsReadOnlyRow[\s\S]*?\n\}\n/u.exec(card)?.[0] ?? ''

    if (
      !readOnlyRow.includes('<ApplicationSettingRow') ||
      /action=/u.test(readOnlyRow)
    ) {
      found.push('user-details-card: a read-only row with an action')
    }

    for (const [piece, source] of Object.entries(changeable)) {
      if (
        !/<ApplicationSettingRow\s[\s\S]*?action=\{\s*<Button\b/u.test(
          source,
        ) ||
        !source.includes("t('details.change')")
      ) {
        found.push(`${piece}: a row without its Change on the right`)
      }

      // Inert only for who lacks the permission of the change.
      if (
        !source.includes('disabledReason={change.reason}') ||
        source.match(/disabledReason/gu)?.length !== 1
      ) {
        found.push(`${piece}: a Change held by more than its permission`)
      }

      if (
        !/<(?:Modal|ApplicationCodeVerification)\b/u.test(source) ||
        !source.includes('onClick={dialog.on}')
      ) {
        found.push(`${piece}: the Change opens no dialog`)
      }
    }

    expect(found).toEqual([])
  })

  // Item 18: a new password shows the strength meter, never the rules as a hint.
  it('measures every new password with the strength meter', () => {
    const found: string[] = []

    for (const [path, source] of sources()) {
      if (!source.includes('autoComplete="new-password"')) {
        continue
      }

      if (!source.includes('showStrength')) {
        found.push(path)
      }

      if (
        /description=\{[^}]*(?:password\.hint|passwordHint|t\('hint'\))/u.test(
          source,
        )
      ) {
        found.push(`${path}: the rules as a hint`)
      }
    }

    expect(found).toEqual([])
  })

  // Items 11, 19: a page's tabs sit at the start of a full-width rail, never stretched across it.
  it('keeps every page tab rail at the start, the triggers at their own width', () => {
    const found: string[] = []

    for (const [path, source] of sources()) {
      if (!path.includes('/features/') || !source.includes('<Tabs')) {
        continue
      }

      if (!/<Tabs\s+block\b/u.test(source)) {
        found.push(path)
      }
    }

    expect(found).toEqual([])
  })

  // Item 19: a detail page keeps its tab in the address.
  it('keeps the active tab of every detail page that has tabs in the address', () => {
    const found: string[] = []

    for (const [path, source] of sources()) {
      const isDetail = /\/routes\/_app\/.+\/\$\w+\.tsx$/u.test(path)
      const hasTabs = /Tabs\b/u.test(source)

      if (!isDetail || !hasTabs) {
        continue
      }

      if (
        !source.includes('tab={search.tab}') ||
        !source.includes('validateSearch')
      ) {
        found.push(path)
      }
    }

    expect(found).toEqual([])
  })

  // Items 6, 9, 10: the shell's header has no border, the rail heads with the company, the page sits in a narrower container.
  it('draws the shell the owner asked for, and every page in the narrower container', () => {
    const shell =
      everything['packages/web-ui']?.[
        'src/layouts/application-shell/application-shell.tsx'
      ] ?? ''
    const found: string[] = []

    expect(shell).not.toMatch(/<Layout\.Header\s[^>]*bordered/u)
    expect(shell).toContain('padding="lg"')
    expect(shell).toContain('PanelLeftIcon')

    const page =
      everything['packages/web-ui']?.[
        'src/ui/application-page/application-page.tsx'
      ] ?? ''

    if (!/<Layout\.Content maxWidth="lg">\s*<Page>/u.test(page)) {
      found.push('application-page: not the narrower container')
    }

    expect(found).toEqual([])
  })

  // Owner, after roadmap 33: the account menu sits in the header in every app, never at the foot of the rail.
  it('keeps the account menu in the header of every app', () => {
    const found: string[] = []

    for (const [path, source] of sources()) {
      if (
        /accountPlacement|<Sidebar\.Footer>|trigger="row"|'row'/u.test(source)
      ) {
        if (/account|application-shell|app-layout/u.test(path)) {
          found.push(path)
        }
      }
    }

    expect(found).toEqual([])
  })

  // Roadmap 33 item 24: the rail's head is the project's mark, the company's name and its @address — text, never a menu.
  it('heads the rail with the mark, the company and its address, and never puts a menu or a management action in it', () => {
    const shell =
      everything['packages/web-ui']?.[
        'src/layouts/application-shell/application-shell.tsx'
      ] ?? ''
    const shellTypes =
      everything['packages/web-ui']?.[
        'src/layouts/application-shell/application-shell.types.ts'
      ] ?? ''
    const brand =
      shell.match(/<Sidebar\.Brand\b[\s\S]*?<\/Sidebar\.Brand>/u)?.[0] ?? ''
    const found: string[] = []

    if (!/logo=\{\s*</u.test(brand)) {
      found.push('the rail head has no mark')
    }

    if (
      !brand.includes('subtitle={fact}') ||
      !/>\s*\{name\}\s*</u.test(brand)
    ) {
      found.push('the rail head is not the name over the address')
    }

    if (/\bbrand\??:/u.test(code(shellTypes))) {
      found.push('the shell takes something in place of the company name')
    }

    for (const [path, source] of sources()) {
      if (path.endsWith('app-layout.tsx') && /\bbrand=/u.test(source)) {
        found.push(`${path}: hands the rail head a piece of its own`)
      }

      if (
        /variant="inline"/u.test(source) &&
        /<ScopeSwitcher\b|OrganizationSwitcher/u.test(source)
      ) {
        found.push(`${path}: a switcher in the company's name`)
      }

      if (
        path.includes('/organization-switcher/') &&
        /\bactions=|createAction=|Creation\b|Deletion\b|Dialog\b/u.test(
          code(source),
        )
      ) {
        found.push(`${path}: the switcher manages; it only switches`)
      }
    }

    expect(found).toEqual([])
  })

  // Roadmap 33 items 22 and 24, and the brand package (ARC-TOP-11): the rail's mark is the favicon — one file of packages/brand, served by every app.
  it('draws the rail’s mark and the sign-in header’s from the brand package, the file every app serves as its favicon', () => {
    const shell =
      everything['packages/web-ui']?.[
        'src/layouts/application-shell/application-shell.tsx'
      ] ?? ''
    const brand =
      shell.match(/<Sidebar\.Brand\b[\s\S]*?<\/Sidebar\.Brand>/u)?.[0] ?? ''
    const railMark = brand.match(
      /logo=\{\s*<Image\b[^>]*\bsrc=\{([^}]+)\}/u,
    )?.[1]
    const mark = `/${BRAND_MARK}`
    const found: string[] = []

    if (railMark !== 'brand.assets.mark') {
      found.push(`the rail’s mark is ${railMark}, not the brand package’s`)
    }

    if (!shell.includes("import { brand } from '@acme/brand'")) {
      found.push('the shell does not read the brand package')
    }

    for (const name of APPS) {
      const files = apps[`apps/${name}`] ?? {}
      const favicon = files['index.html']?.match(
        /<link href="([^"]+)" rel="icon"/u,
      )?.[1]

      if (favicon !== mark) {
        found.push(
          `apps/${name}: favicon ${favicon} is not the rail’s mark ${mark}`,
        )
      }

      if (
        !files['vite.config.ts']?.includes(
          "publicDir: '../../packages/brand/public'",
        )
      ) {
        found.push(`apps/${name}: does not serve the brand package's files`)
      }
    }

    const authLayout =
      apps['apps/auth']?.['src/layouts/auth-layout/auth-layout.tsx'] ?? ''
    const authHeader =
      authLayout.match(/<Layout\.Header\b[\s\S]*?\/>\s*<Layout\.Main>/u)?.[0] ??
      ''
    const authMark = authHeader.match(/<Image\b[^>]*\bsrc=\{([^}]+)\}/u)?.[1]

    if (authMark !== 'brand.assets.mark') {
      found.push(
        `apps/auth: the sign-in header's mark ${authMark} is not the rail’s mark ${mark}`,
      )
    }

    if (/initialsOf\(|<Avatar\b/u.test(authHeader)) {
      found.push('apps/auth: the sign-in header draws initials for the mark')
    }

    if (!/\{brand\.name\}/u.test(authHeader)) {
      found.push('apps/auth: the sign-in header does not name the brand')
    }

    expect(found).toEqual([])
  })

  // Roadmap 33 item 24: creating, editing and deleting the organization (and its workspaces) are tabs of the settings modal.
  it('manages the organization and its workspaces in the account settings, never in the rail', () => {
    const consoleApp = everything['apps/console'] ?? {}
    const settings =
      everything['packages/web-ui']?.[
        'src/features/account/components/user-account-settings/user-account-settings.tsx'
      ] ?? ''
    const management =
      consoleApp[
        'src/features/organization/hooks/use-organization-management/use-organization-management.tsx'
      ] ?? ''

    expect(settings).toMatch(
      /<Modal\.Rail\.Group label=\{management\.label\}>/u,
    )
    expect(consoleApp['src/layouts/app-layout/app-layout.tsx']).toContain(
      'management={organizationManagement}',
    )
    expect(management).toContain('<OrganizationManagement')
    expect(management).toMatch(
      /workspace_mode === 'multi'[\s\S]*<WorkspaceManagement/u,
    )

    const organization =
      consoleApp[
        'src/features/organization/components/organization-management/organization-management.tsx'
      ] ?? ''

    for (const piece of [
      '<OrganizationDialog',
      '<OrganizationFounding',
      '<OrganizationDeletion',
    ]) {
      expect(organization, piece).toContain(piece)
    }
  })

  // Roadmap 33 item 27: the account menu holds the Appearance as a pill of segments.
  // Item 44 (owner, 2026-12-04): the language left the menu; it lives in the Preferences only.
  it('gives every account menu the appearance and no language; the language is a field of the preferences', () => {
    const ui = everything['packages/web-ui'] ?? {}
    const menu =
      ui[
        'src/features/account/components/user-account-menu/user-account-menu.tsx'
      ] ?? ''
    const withLanguage =
      ui[
        'src/layouts/user-account-with-language/user-account-with-language.tsx'
      ] ?? ''

    expect(menu).toMatch(/<AccountMenu\s+appearance\b/u)
    expect(menu).not.toMatch(
      /preferences=|onLanguageChange|applicationLocales/u,
    )
    expect(menu).not.toMatch(/GlobeIcon|onOpenLanguage/u)
    expect(withLanguage).not.toContain('onLanguageChange')
    expect(withLanguage).toContain('languageSetting={')
    expect(
      Object.keys(ui).filter((path) => path.includes('user-language-dialog')),
    ).toEqual([])
  })
})

/**
 * Items 20 and 22 of roadmap 33's second review: the sign-in offers an account
 * only where the client founds customers, and every front wears the project's
 * mark from one file.
 */
describe('the second review of roadmap 33 (items 20, 22)', () => {
  const auth = apps['apps/auth'] as GeneratedFiles

  it('offers sign-up only through a client that opens it, on the screen and on the route', () => {
    const found: string[] = []

    for (const [path, source] of Object.entries(auth)) {
      if (!isSource(path) || isTest(path)) {
        continue
      }

      const offersSignUp = /t\('signUp'\)|refusal\.denied/u.test(code(source))

      if (offersSignUp && !/opensSignUp\(/u.test(source)) {
        found.push(
          `${path}: shows the way to sign up without asking opensSignUp`,
        )
      }
    }

    const route = auth['src/routes/_auth/sign-up.tsx'] ?? ''

    if (
      !/beforeLoad[\s\S]*opensSignUp\(search\.client_id\)[\s\S]*throw redirect/u.test(
        route,
      )
    ) {
      found.push('src/routes/_auth/sign-up.tsx: opens for any client')
    }

    expect(found).toEqual([])
  })

  it('gives every app the favicon of the brand package, one file for all', () => {
    const found: string[] = []

    const brand = generateBrandFiles({
      brand: {
        color: '#14161B',
        product: 'Acme',
      },
      devDependencies: {},
      features: DEFAULT_FEATURES,
      scope: '@acme',
    })

    for (const asset of BRAND_ASSETS) {
      expect(brand[`${BRAND_PUBLIC_DIRECTORY}/${asset}`], asset).toMatch(
        /^<svg [^>]*viewBox/u,
      )
    }

    for (const [root, generated] of Object.entries(apps)) {
      const html = generated['index.html'] ?? ''
      const vite = generated['vite.config.ts'] ?? ''
      const ownPublic = Object.keys(generated).filter((path) =>
        path.startsWith('public/'),
      )

      if (
        !html.includes(
          `<link href="/${BRAND_MARK}" rel="icon" type="image/svg+xml" />`,
        )
      ) {
        found.push(`${root}/index.html: links no favicon`)
      }

      if (
        !vite.includes(
          `publicDir: '../../packages/brand/${BRAND_PUBLIC_DIRECTORY}'`,
        )
      ) {
        found.push(`${root}/vite.config.ts: serves no brand package files`)
      }

      if (ownPublic.length > 0) {
        found.push(
          `${root}: a public folder of its own (${ownPublic.join(', ')})`,
        )
      }
    }

    const blueprint = generateBlueprintFiles({
      apiUrl: 'http://localhost:3000',
      blueprintPassword: 'codigo-42',
      devDependencies: {},
      features: DEFAULT_FEATURES,
      project: 'acme',
      sessionSecret: 'segredo-de-teste-com-mais-de-32-caracteres-0123',
    })
    const layout = blueprint['src/app/layout.tsx'] ?? ''
    const shown = blueprint['src/lib/brand.ts'] ?? ''

    if (
      !(
        layout.includes('icon: BRAND_MARK.src') &&
        shown.includes(`packages/brand/${BRAND_PUBLIC_DIRECTORY}/${BRAND_MARK}`)
      )
    ) {
      found.push('blueprint: its favicon is not the brand package’s')
    }

    expect(found).toEqual([])
  })
})

/**
 * Items 23, 25, 26 and 29 of roadmap 33's second review: one list template,
 * one row-actions column, the rows per page that reach the request, and an
 * icon on every page title — each read off every generated front.
 */
describe('the second review of roadmap 33 (items 23, 25, 26, 29)', () => {
  const sources = () =>
    files().filter(([path]) => isSource(path) && !isTest(path))
  const ui = everything['packages/web-ui'] ?? {}

  // Item 23: the space between a list's tools and its rows is the list template's, on every list screen.
  it('composes every list screen from the one list template, spaced by it alone', () => {
    const template = ui['src/ui/application-list/application-list.tsx'] ?? ''
    const found: string[] = []

    if (
      !/<Flex[\s\S]*?gap="lg"[\s\S]*?<Page\.Toolbar>[\s\S]*<Page\.Content>/u.test(
        template,
      )
    ) {
      found.push(
        'application-list: not the tools over the rows, one page rhythm apart',
      )
    }

    for (const [path, source] of sources()) {
      const isTemplate = path.endsWith(
        '/src/ui/application-list/application-list.tsx',
      )

      if (!isTemplate && /<Page\.Toolbar\b/u.test(source)) {
        found.push(`${path}: spaces a list by hand`)
      }

      const isRoute = /\/src\/routes\//u.test(path)
      const toolbars = source.match(/<\w+Toolbar\b/gu)?.length ?? 0
      const lists = source.match(/<ApplicationList\b/gu)?.length ?? 0

      if (isRoute && toolbars !== lists) {
        found.push(`${path}: ${toolbars} list tools, ${lists} list templates`)
      }
    }

    expect(found).toEqual([])
  })

  // Item 25: every table with row actions takes the one column: "Options", the "…" centred, pinned right.
  it('gives every table with row actions the one centred Options column', () => {
    const column =
      ui['src/hooks/use-row-actions-column/use-row-actions-column.ts'] ?? ''
    const found: string[] = []

    for (const property of [
      "align: 'center'",
      "key: 'actions'",
      "label: t('column')",
      "sticky: 'right'",
    ]) {
      if (!column.includes(property)) {
        found.push(`use-row-actions-column: no ${property}`)
      }
    }

    for (const [path, source] of sources()) {
      if (path.includes('/hooks/use-row-actions-column/')) {
        continue
      }

      if (/key: 'actions'/u.test(source)) {
        found.push(`${path}: an actions column of its own`)
      }

      const isTable = /<Table\b/u.test(source)
      const hasRowActions =
        /<ActionMenu\b/u.test(source) ||
        /import \{[^}]*\b\w+Actions\b[^}]*\} from '@\/features\//u.test(source)

      if (isTable && hasRowActions && !/useRowActionsColumn</u.test(source)) {
        found.push(`${path}: row actions outside the shared column`)
      }
    }

    expect(found).toEqual([])
  })

  // Owner, 2026-12-02: a list of the person's own inside the account settings is a card-less list read page by page, never a table.
  it('lists what the account settings hold of the person as a plain List read page by page: no Table, no Card', () => {
    const ui = everything['packages/web-ui'] ?? {}
    const account = 'src/features/account/components'
    const sessions = code(
      ui[`${account}/user-session-list/user-session-list.tsx`] ?? '',
    )
    const settings = code(ui[`${account}/user-account/user-account.tsx`] ?? '')
    const found: string[] = []

    for (const [path, source] of Object.entries(ui)) {
      if (!path.startsWith(`${account}/`) || isTest(path)) {
        continue
      }

      if (/<Table\b|useRowActionsColumn/u.test(code(source))) {
        found.push(`${path}: a table in the account settings`)
      }

      if (/-card\//u.test(path) && /\bsession/iu.test(path)) {
        found.push(`${path}: the sessions wrapped in a card`)
      }
    }

    for (const [part, pattern] of [
      [
        'a List',
        /<List\b/u,
      ],
      [
        'read page by page',
        /infinite=\{\{/u,
      ],
      [
        'the next page asked as the end comes into view',
        /\bonLoadMore,/u,
      ],
      [
        'a row while the next page loads',
        /loadingMoreText: /u,
      ],
      [
        'the end of the list said',
        /endReachedSection: /u,
      ],
      [
        'a failed next page kept apart from the read',
        /error: failedMore,/u,
      ],
    ] as const) {
      if (!pattern.test(sessions)) {
        found.push(`user-session-list: not ${part}`)
      }
    }

    if (/<Card\b/u.test(sessions)) {
      found.push('user-session-list: a Card around the list')
    }

    if (!/sessions: security \? \(\s*<UserSessionList\b/u.test(settings)) {
      found.push('user-account: the sessions section is not the list itself')
    }

    for (const name of [
      'console',
      'backoffice',
    ]) {
      const security = code(
        everything[`apps/${name}`]?.[
          'src/features/account/hooks/use-user-security/use-user-security.ts'
        ] ?? '',
      )

      for (const piece of [
        'listSessions.infinite(',
        'useInfiniteDataOutcome({',
        'failedMore: sessionsQuery.isFetchNextPageError',
      ]) {
        if (!security.includes(piece)) {
          found.push(`apps/${name} use-user-security: no ${piece}`)
        }
      }
    }

    expect(found).toEqual([])
  })

  // Item 26: rows per page reach the request — the pager starts over at page 1 with the new size, and a spec proves it end to end.
  it('hands a new page size up whole, and proves it reaches the request', () => {
    const pager = ui['src/support/list-search/list-search.ts'] ?? ''
    const consoleApp = everything['apps/console'] ?? {}
    const spec =
      consoleApp[
        'src/features/members/components/membership-table/membership-table.test.tsx'
      ] ?? ''
    const found: string[] = []

    if (
      (pager.match(
        /onRowsPerPageChange: \(limit\) =>\s*onChange\(\{\s*limit,\s*mode: 'page',\s*page: 1,/gu,
      )?.length ?? 0) !== 2
    ) {
      found.push(
        'pagerOf: a new size does not start over at page 1, whole, in both modes',
      )
    }

    if (
      !/name: pagination\.rowsPerPage[\s\S]*expect\(read\)\.toHaveBeenLastCalledWith\(\s*\{\s*limit: '50',/u.test(
        spec,
      )
    ) {
      found.push(
        'membership-table.test: no proof that rows per page reach the request',
      )
    }

    expect(found).toEqual([])
  })

  // Item 29: every page title carries an icon — the one of its rail item — from the one header template.
  it('titles every page with an icon, its rail item’s where it has one', () => {
    const found: string[] = []

    for (const [path, source] of sources()) {
      const isTemplate = path.endsWith(
        '/src/ui/application-page-header/application-page-header.tsx',
      )

      if (!isTemplate && /<Page\.Header\b/u.test(source)) {
        found.push(`${path}: a page title outside the header template`)
      }

      for (const [header] of source.matchAll(
        /^( *)<ApplicationPageHeader\b[\s\S]*?\n\1\/>/gmu,
      )) {
        if (!/\n\s+icon=\{</u.test(header)) {
          found.push(`${path}: a page title without its icon`)
        }
      }
    }

    for (const audience of [
      'console',
      'backoffice',
    ]) {
      const generated = everything[`apps/${audience}`] ?? {}

      for (const page of railOf(audience).flatMap((section) => section.pages)) {
        const routePath =
          page.to === '/'
            ? 'src/routes/_app/index.tsx'
            : [
                `src/routes/_app${page.to}.tsx`,
                `src/routes/_app${page.to}/index.tsx`,
              ].find((candidate) => generated[candidate] !== undefined)
        const route = routePath ? (generated[routePath] ?? '') : ''
        const pieces = [
          ...route.matchAll(/<(\w+(?:PageHeader|Overview))\b/gu),
        ].map((match) => match[1])
        const headers = Object.entries({
          ...everything['packages/web-ui'],
          ...generated,
        }).filter(
          ([path, source]) =>
            path.includes('/features/') &&
            !isTest(path) &&
            pieces.some((piece) =>
              source.includes(`export function ${piece}(`),
            ) &&
            source.includes('<ApplicationPageHeader'),
        )

        if (headers.length === 0) {
          found.push(`apps/${audience} ${page.to}: no page header found`)
        }

        for (const [path, source] of headers) {
          if (!source.includes(`icon={<${page.icon} `)) {
            found.push(
              `apps/${audience}/${path}: not the ${page.icon} of its rail item`,
            )
          }
        }
      }
    }

    expect(found).toEqual([])
  })
})

/**
 * The owner's decision of 2026-12-02 (ux-pattern-skill 08-overlays, "Prova
 * de endereço por código"): every step that proves an address with a code,
 * in the shared package and in the product apps, is the one shared dialog,
 * and that dialog carries the whole anatomy — never a thin modal again.
 */
describe('the code dialog of 2026-12-02', () => {
  const piece =
    'src/ui/application-code-verification/application-code-verification.tsx'
  const productSources = () =>
    files().filter(
      ([path]) =>
        /^(?:apps\/(?:console|backoffice)|packages\/web-ui)\//u.test(path) &&
        isSource(path) &&
        !isTest(path),
    )

  it('proves every address with the shared code dialog, never an OTP dialog of its own', () => {
    const found: string[] = []

    for (const [path, source] of productSources()) {
      const isPiece = path === `packages/web-ui/${piece}`

      if (isPiece) {
        continue
      }

      if (/<OTPInput\b/u.test(code(source))) {
        found.push(`${path}: a code field outside the shared code dialog`)
      }
    }

    const ui = webUiOf(BOTH_CONTACTS)

    for (const consumer of [
      'user-contact-verification',
      'user-email-setting',
      'user-phone-setting',
    ].map((name) => `src/features/account/components/${name}/${name}.tsx`)) {
      if (!/<ApplicationCodeVerification\b/u.test(ui[consumer] ?? '')) {
        found.push(`${consumer}: not the shared code dialog`)
      }
    }

    expect(found).toEqual([])
  })

  it('gives the shared code dialog its whole anatomy', () => {
    const source = code(everything['packages/web-ui']?.[piece] ?? '')
    const anatomy: [
      string,
      RegExp,
    ][] = [
      [
        'an icon tile in the header',
        /<Modal\.Header\b[\s\S]*?<ApplicationCodeVerificationHeader\b/u,
      ],
      [
        'the icon drawn in a tinted tile',
        /<Box\s+bg="muted"[\s\S]*?\{mark\}/u,
      ],
      [
        'a subtitle saying why',
        /<Modal\.Header\.Description>\{description\}/u,
      ],
      [
        'the two steps shown',
        /<Stepper\b[\s\S]*?<Stepper\.Step\b[\s\S]*?<Stepper\.Step\b/u,
      ],
      [
        'what proving the address gives',
        /highlights\.map\(/u,
      ],
      [
        'Send code and Verify full width',
        /<Button\s+block\s+loading=\{sending\}\s+type="submit"[\s\S]*?<Button\s+block\s+disabledReason=/u,
      ],
      [
        'the address in emphasis on the code step',
        /<Typography\s+align="center"\s+weight="semibold"\s*>\s*\{target\}/u,
      ],
      [
        'the code centred and large',
        /<Flex justify="center">\s*<OTPInput\b[\s\S]*?size="lg"/u,
      ],
      [
        'the code sent on its own at six digits',
        /const complete = isCompleteCode\(typed\)\s+if \(complete && !submitting\)/u,
      ],
      [
        'a resend countdown',
        /useResendCountdown\([\s\S]*?t\('resendIn'[\s\S]*?countdown\.time/u,
      ],
      [
        'the tip under the code',
        /t\('tip'\)/u,
      ],
      [
        'a success state with its icon and Done',
        /<CircleCheckBigIcon\b[\s\S]*?\{verifiedTitle\}[\s\S]*?t\('done'\)/u,
      ],
      [
        'the refusal inside the dialog',
        /<Alert variant="destructive">/u,
      ],
      [
        'the unexpected as a toast and a report',
        /reportError\(error\)\s*toast\.error\(/u,
      ],
      [
        'the leave guard',
        /useUnsaved\(/u,
      ],
    ]
    const missing = anatomy
      .filter(([, pattern]) => !pattern.test(source))
      .map(([part]) => part)

    expect(missing).toEqual([])
  })
})

describe('an action the person may not run', () => {
  const HOOK =
    'packages/web-ui/src/hooks/use-permission-reason/use-permission-reason.ts'

  it('says which permission is missing, on every screen', () => {
    const found = files()
      .filter(([path]) => path !== HOOK && isSource(path) && !isTest(path))
      .filter(([, source]) =>
        /\buseProtected\(|<Protected\b/u.test(code(source)),
      )
      .map(([path]) => path)

    expect(found).toEqual([])
  })

  it('is never decided by the name of a role', () => {
    const found = files()
      .filter(([path]) => isSource(path) && !isTest(path))
      .filter(([, source]) =>
        /\brole\.key\s*[!=]==|\brole_key\s*[!=]==/u.test(code(source)),
      )
      .map(([path]) => path)

    expect(found).toEqual([])
  })
})

/**
 * ux-pattern-skill 01-auth (and 08-overlays): every screen that takes a code
 * shows the resend countdown ("Resend code in 0:45"), and "Resend" stays
 * inert while it runs — the countdown is its reason. The countdown is the one
 * hook of `packages/web-ui`, never a timer of a screen's own.
 */
describe('the resend countdown on every code-entry surface', () => {
  const hook =
    'packages/web-ui/src/hooks/use-resend-countdown/use-resend-countdown.ts'
  const frontSources = () =>
    files().filter(
      ([path]) =>
        /^(?:apps\/(?:auth|console|backoffice)|packages\/web-ui)\//u.test(
          path,
        ) &&
        isSource(path) &&
        !isTest(path),
    )
  const codeEntrySurfaces = () =>
    frontSources()
      .filter(([, source]) => /<OTPInput\b/u.test(code(source)))
      .map(([path]) => path)

  it('finds the code-entry surfaces it guards', () => {
    expect(codeEntrySurfaces()).toEqual(
      expect.arrayContaining([
        'apps/auth/src/features/code-sign-in/components/user-code-sign-in-form/user-code-sign-in-form.tsx',
        'apps/auth/src/features/invitation/components/invitation-acceptance/invitation-acceptance.tsx',
        'apps/auth/src/features/password-reset/components/user-password-reset-form/user-password-reset-form.tsx',
        'packages/web-ui/src/ui/application-code-verification/application-code-verification.tsx',
      ]),
    )
  })

  it('counts the resend down with the shared hook on every surface, inert while it runs', () => {
    const found: string[] = []

    for (const path of codeEntrySurfaces()) {
      const body = code(Object.fromEntries(frontSources())[path] ?? '')

      if (!/\buse(?:ResendCountdown|SentCode)\(/u.test(body)) {
        found.push(`${path}: no shared resend countdown`)
      }

      if (!/disabled=\{countdown\.waiting\}/u.test(body)) {
        found.push(`${path}: "Resend" not inert while the countdown runs`)
      }

      if (
        !/t\('resendIn',\s*\{\s*time:\s*countdown\.time,?\s*\}\)/u.test(body)
      ) {
        found.push(`${path}: the countdown not shown on "Resend"`)
      }

      if (!/countdown\.restart\(\w/u.test(body)) {
        found.push(`${path}: the countdown not started over on a resend`)
      }
    }

    expect(found).toEqual([])
  })

  it('keeps the countdown in the one hook, exported by web-ui, never a timer of a screen', () => {
    const found = frontSources()
      .filter(([path]) => path !== hook)
      .filter(([, source]) =>
        /\bsetInterval\(|\bformatCountdown\b|\bsecondsUntil\b/u.test(
          code(source),
        ),
      )
      .map(([path]) => path)

    expect(found).toEqual([])
    expect(everything['packages/web-ui']?.['src/index.ts']).toContain(
      "export * from '@/hooks/use-resend-countdown/index.js'",
    )
  })

  it('leaves the real clock and the stubs to the shared setup: no spec restores them by hand', () => {
    const found = files()
      .filter(([path]) => isTest(path))
      .filter(([, source]) =>
        /\bafterEach\s*\(|\buseRealTimers\(|\bunstubAllGlobals\(|\brestoreAllMocks\(/u.test(
          code(source),
        ),
      )
      .map(([path]) => path)

    expect(found).toEqual([])
  })
})

/**
 * The owner's decisions of 2026-12-02: a detail page sits in the same
 * container as its list; every link React UI renders follows the router, so
 * going back is never a document load; and a moment is read as a distance
 * ("5 minutes ago"), the exact date and time a hover away.
 */
describe('the owner decisions of 2026-12-02', () => {
  const sources = () =>
    files().filter(([path]) => isSource(path) && !isTest(path))
  const products = () =>
    sources().filter(([path]) =>
      /^(?:apps\/(?:console|backoffice)|packages\/web-ui)\//u.test(path),
    )

  it('sets every page of a product app in the one page container, detail as wide as its list', () => {
    const found: string[] = []

    for (const [path, source] of products()) {
      const isTemplate = path.endsWith(
        '/src/ui/application-page/application-page.tsx',
      )
      const body = code(source)

      if (!isTemplate && /<Layout\.Content\b/u.test(body)) {
        found.push(`${path}: a page container outside the page template`)
      }

      if (!isTemplate && /<Page[\s>]/u.test(body)) {
        found.push(`${path}: a Page outside the page template`)
      }

      if (/<Page\b[^>]*\bwidth=/u.test(body)) {
        found.push(`${path}: a page with a width of its own`)
      }

      const isPageRoute =
        /\/src\/routes\/_app\//u.test(path) && /createFileRoute\(/u.test(body)

      if (isPageRoute && !/<ApplicationPage>/u.test(body)) {
        found.push(`${path}: a route not rendered through ApplicationPage`)
      }
    }

    expect(found).toEqual([])
  })

  it('hands every app’s router to React UI, so its links never reload the document', () => {
    const found: string[] = []

    for (const name of APPS) {
      const root =
        everything[`apps/${name}`]?.[
          'src/layouts/root-layout/root-layout.tsx'
        ] ?? ''

      if (!/<TuryProvider\b[^>]*\n\s+navigation=\{navigation\}/u.test(root)) {
        found.push(`apps/${name}: TuryProvider without navigation`)
      }

      if (!/router\.navigate\(\{\s*href,\s*\}\)/u.test(root)) {
        found.push(`apps/${name}: navigation that is not the router’s`)
      }
    }

    for (const [path, source] of sources()) {
      if (/<a\b/u.test(code(source))) {
        found.push(
          `${path}: a raw <a>; links are React UI’s, which follow the router`,
        )
      }
    }

    expect(found).toEqual([])
  })

  it('reads every moment (an _at value) as a timestamp: relative, the exact instant on hover', () => {
    const found: string[] = []

    for (const [path, source] of sources()) {
      const body = code(source)

      for (const [element] of body.matchAll(/<DateText\b[\s\S]*?\/>/gu)) {
        if (/value=\{[\w.?]+_at\}/u.test(element)) {
          if (!/variant="timestamp"/u.test(element)) {
            found.push(`${path}: an _at value not read as a timestamp`)
          }
        }
      }

      if (
        /\.toLocale(?:Date|Time)?String\(|new Intl\.DateTimeFormat\(|\bformat\.(?:dateTime|relativeTime)\(|from 'date-fns'/u.test(
          body,
        )
      ) {
        found.push(`${path}: a date written by hand instead of DateText`)
      }

      if (/\b\w+_at\b[^\n]*\.(?:getTime|toISOString)\(\)[^\n]*\}/u.test(body)) {
        found.push(`${path}: an _at value rendered without DateText`)
      }
    }

    expect(found).toEqual([])
  })
})

/**
 * The owner's finding of 2026-12-02: the roles the product ships (Owner,
 * Admin, Member, Operator) are stored once, in English, and read English
 * under pt-BR. Every app says them through `useRoleText` of `packages/web-ui`,
 * by key, from `iam.shippedRoles` of its own catalogue; the keys are the
 * seed's, and the English words are what the seed stores.
 */
describe('the roles the product ships, in the reader’s language', () => {
  const seed = [
    'entities/role/role.constants.ts',
    'support/iam.seed.data.ts',
  ]
    .map((path) => iamDomain[`src/${path}`])
    .join('\n')

  function seededRoles(): {
    description: string
    key: string
    name: string
  }[] {
    const constants = Object.fromEntries(
      [
        ...seed.matchAll(/export const (\w+_ROLE_KEY) = '([\w-]+)'/gu),
      ].map((match) => [
        match[1],
        match[2],
      ]),
    )
    const list = seed.slice(seed.indexOf('export const SHIPPED_ROLE_SEEDS'))

    return [
      ...list.matchAll(
        /description:\s*'([^']+)',\s*key:\s*(?:'([\w-]+)'|(\w+)),\s*kind:\s*'\w+',\s*name:\s*'([^']+)'/gu,
      ),
    ].map((match) => ({
      description: match[1] ?? '',
      key: match[2] ?? constants[match[3] ?? ''] ?? '',
      name: match[4] ?? '',
    }))
  }

  it('words every shipped role of the seed, in English as the seed stores it', () => {
    const roles = seededRoles()

    expect(roles.map((role) => role.key).sort()).toEqual(
      [
        ...shippedRoleKeysOf(WITH_WORKSPACES),
      ].sort(),
    )

    for (const role of roles) {
      const words =
        SHIPPED_ROLES_COPY[role.key as keyof typeof SHIPPED_ROLES_COPY]

      expect(words.name.en, role.key).toBe(role.name)
      expect(words.description.en, role.key).toBe(role.description)
    }
  })

  it('lists the seed’s keys in the domain’s SHIPPED_ROLE_KEYS, the keys a list search may name', () => {
    const constants = Object.fromEntries(
      [
        ...seed.matchAll(/export const (\w+_ROLE_KEY) = '([\w-]+)'/gu),
      ].map((match) => [
        match[1],
        match[2],
      ]),
    )
    const tuple =
      /export const SHIPPED_ROLE_KEYS = \[([^\]]*)\] as const/u.exec(
        seed,
      )?.[1] ?? ''
    const listed = tuple
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => entry !== '')
      .map((entry) => constants[entry] ?? entry)

    expect(listed.sort()).toEqual(
      seededRoles()
        .map((role) => role.key)
        .sort(),
    )
  })

  it('puts the shipped roles in every app’s iam namespace, in each locale', () => {
    const found: string[] = []

    for (const name of APPS) {
      for (const locale of LOCALES) {
        const path = `src/i18n/${locale}/iam/index.ts`
        const source = apps[`apps/${name}`]?.[path] ?? ''

        for (const key of shippedRoleKeysOf(WITH_WORKSPACES)) {
          const words = SHIPPED_ROLES_COPY[key].name[locale]

          if (!source.includes(words)) {
            found.push(`apps/${name}/${path}: no ${key} (${words})`)
          }
        }
      }
    }

    expect(found).toEqual([])
  })

  it('never shows a role’s stored name or description raw: always through useRoleText', () => {
    const hook = 'packages/web-ui/src/hooks/use-role-text/use-role-text.ts'
    const found = files()
      .filter(([path]) => isSource(path) && !isTest(path) && path !== hook)
      .flatMap(([path, source]) => {
        const body = code(source)
        const raw =
          /\b(?:role|chosen)\??\.(?:name|description)\b/u.test(body) ||
          /optionLabel="name"\s+optionValue="role_id"/u.test(body) ||
          (/\/features\/roles\//u.test(path) &&
            /\brow\.(?:name|description)\b/u.test(body))

        return raw
          ? [
              path,
            ]
          : []
      })

    expect(found).toEqual([])
    expect(everything['packages/web-ui']?.['src/index.ts']).toContain(
      "export * from '@/hooks/use-role-text/index.js'",
    )
  })
})

/**
 * The same finding, on the role list's search: a shipped role is stored in
 * English, so typing its words in another language matched nothing. The
 * client reads the term against the words it shows (`shippedKeysMatching` of
 * `useRoleText`) and sends the keys as `search_key`; the API matches those
 * keys beside the stored names (`search.matchingValues` of nestjs-database).
 */
/** The text between each call's parentheses, nested ones included. */
function argumentsOf(body: string, call: string): string[] {
  const found: string[] = []
  let start = body.indexOf(call)

  while (start !== -1) {
    let depth = 1
    let index = start + call.length

    while (index < body.length && depth > 0) {
      depth += body[index] === '(' ? 1 : body[index] === ')' ? -1 : 0
      index += 1
    }

    found.push(body.slice(start + call.length, index - 1))
    start = body.indexOf(call, index)
  }

  return found
}

describe('the role list finds a shipped role by the words the reader sees', () => {
  it('declares search_key on the list and matches it beside the name', () => {
    const contracts = iamRouteContractSources(
      DEFAULT_FEATURES,
      [
        'backoffice',
        'console',
      ],
      {
        __SCOPE__: '@acme',
      },
    )
    const lists = Object.entries(contracts).filter(([path]) =>
      path.endsWith('/role/role.controller.contract.ts'),
    )
    const listRoles =
      iamDomain['src/use-cases/role/list-roles/list-roles.use-case.ts'] ?? ''

    expect(lists).toHaveLength(2)

    for (const [path, contract] of lists) {
      expect(contract, path).toMatch(
        /QuerySchema\(\{[\s\S]*?search_key: ListSchema\(SHIPPED_ROLE_KEYS\)/u,
      )
    }

    expect(code(listRoles)).toMatch(
      /matchingValues:\s*\{\s*key:\s*query\.search_key/u,
    )
  })

  it('sends the keys of the shipped roles the term reads like, wherever the list is searched', () => {
    const found = files()
      .filter(([path]) => isSource(path) && !isTest(path))
      .flatMap(([path, source]) => {
        const body = code(source)
        const searched = argumentsOf(body, 'useListRoles(').some((argument) =>
          /\.\.\.|\bsearch\b/u.test(argument),
        )
        const resolved =
          /search_key:\s*listToQuery\(/u.test(body) &&
          /shippedKeysMatching\(/u.test(body)

        return searched && !resolved
          ? [
              path,
            ]
          : []
      })

    expect(found).toEqual([])
    expect(
      everything['apps/console']?.[
        'src/features/roles/components/role-table/role-table.tsx'
      ],
    ).toContain('shippedKeysMatching(list.search)')
  })
})

/**
 * The same class of bug, on the permissions: each is seeded with an English
 * description, and the role editor read it raw under pt-BR. The console says
 * them through `usePermissionText` of `packages/web-ui`, by key, from
 * `iam.shippedPermissions.<audience>.<resource>.<action>` of its catalogue.
 */
describe('the permissions the product ships, in the reader’s language', () => {
  const seed =
    iamDomain['src/entities/permission/permission.constants.ts'] ?? ''

  function seededPermissions(): {
    description: string
    group: string
    key: string
    title: string
  }[] {
    const list = seed.slice(seed.indexOf('export const PERMISSIONS'))

    return [
      ...list.matchAll(
        /description:\s*'([^']+)',\s*group:\s*'(\w+)',\s*key:\s*PERMISSION\.(\w+)\.(\w+)\.(\w+),\s*title:\s*'([^']+)',/gu,
      ),
    ].map((match) => ({
      description: match[1] ?? '',
      group: match[2] ?? '',
      key: `${match[3]}:${match[4]}.${match[5]}`,
      title: match[6] ?? '',
    }))
  }

  it('words every seeded permission — title and description, in English as the seed stores them — under a snake_case key and a worded group', () => {
    const permissions = seededPermissions()

    expect(permissions.length).toBeGreaterThan(0)
    expect(permissions.map((permission) => permission.key).sort()).toEqual(
      [
        ...shippedPermissionKeysOf(WITH_WORKSPACES),
      ].sort(),
    )

    for (const permission of permissions) {
      const words =
        SHIPPED_PERMISSIONS_COPY[
          permission.key as keyof typeof SHIPPED_PERMISSIONS_COPY
        ]

      expect(words.description.en, permission.key).toBe(permission.description)
      expect(words.title.en, permission.key).toBe(permission.title)
      expect(permission.key).toMatch(/^[a-z_]+:[a-z_]+\.[a-z_]+$/u)
      expect(Object.keys(PERMISSION_GROUPS_COPY), permission.key).toContain(
        permission.group,
      )
    }
  })

  it('holds every shipped permission in each locale of every app that says one', () => {
    const found: string[] = []
    const speakers = APPS.filter((name) =>
      Object.entries(apps[`apps/${name}`] ?? {}).some(
        ([path, source]) =>
          isSource(path) &&
          !isTest(path) &&
          /usePermissionText\(|<Permission(?:Picker|Summary)\b/u.test(source),
      ),
    )

    expect(speakers).toContain('console')

    for (const name of speakers) {
      for (const locale of LOCALES) {
        const path = `src/i18n/${locale}/iam/index.ts`
        const source = apps[`apps/${name}`]?.[path] ?? ''

        for (const key of shippedPermissionKeysOf(WITH_WORKSPACES)) {
          for (const words of [
            SHIPPED_PERMISSIONS_COPY[key].title[locale],
            SHIPPED_PERMISSIONS_COPY[key].description[locale],
          ]) {
            if (!source.includes(words)) {
              found.push(`apps/${name}/${path}: no ${key} (${words})`)
            }
          }
        }

        for (const [group, words] of Object.entries(PERMISSION_GROUPS_COPY)) {
          if (!source.includes(words[locale])) {
            found.push(
              `apps/${name}/${path}: no group ${group} (${words[locale]})`,
            )
          }
        }
      }
    }

    expect(found).toEqual([])
  })

  it('never shows a permission’s stored description raw: always through usePermissionText', () => {
    const hook =
      'packages/web-ui/src/hooks/use-permission-text/use-permission-text.ts'
    const found = files()
      .filter(([path]) => isSource(path) && !isTest(path) && path !== hook)
      .flatMap(([path, source]) =>
        /\bpermission\??\.description\b/u.test(code(source))
          ? [
              path,
            ]
          : [],
      )

    expect(found).toEqual([])
    expect(everything['packages/web-ui']?.['src/index.ts']).toContain(
      "export * from '@/hooks/use-permission-text/index.js'",
    )
  })
})
