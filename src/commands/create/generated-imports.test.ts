import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { builtinModules } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { API, type Snapshot } from 'typescript/unstable/sync'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { GeneratedFiles } from '../../workspace/fs.js'
import { TURYSTACK_PACKAGES } from '../../workspace/turystack.js'
import { generateDomainFiles } from '../add/domain/domain-template.js'
import {
  generateFlowFiles,
  generateOrchestrationFiles,
  ORCHESTRATION_PACKAGE,
} from '../add/flow/flow-template.js'
import { audiencesOf, productAppsOf } from './create-workspace.js'
import {
  AUDIT_PACKAGE,
  apiPackageOf,
  DATABASE_PACKAGE,
  DOMAIN_PACKAGE,
  IAM_PACKAGE,
  OAUTH_CLIENTS_DEV,
  type PackageSet,
  withAuditPeer,
} from './dependencies.js'
import {
  assertAnswersFit,
  problemsOf,
  questionOf,
  viewOf,
} from './questions/answers.js'
import { notBuiltYet } from './questions/built.js'
import { QUESTIONS } from './questions/catalog.js'
import {
  DEFAULT_FEATURES,
  FEATURES,
  type Feature,
  featuresOf,
} from './questions/features.js'
import type { Answers, QuestionId } from './questions/types.js'
import { generateApiFiles, generateAudienceApiFiles } from './templates/api.js'
import { generateAuditFiles } from './templates/audit.js'
import { generateBrandFiles } from './templates/brand.js'
import { generateContractFiles } from './templates/contract.js'
import { generateDatabaseFiles } from './templates/database.js'
import { generateEventsFiles } from './templates/events.js'
import { generateIamFiles } from './templates/iam.js'
import { generateOAuthClientsFiles } from './templates/oauth-clients.js'
import { generateWebFiles } from './templates/web.js'
import { generateWebUiFiles } from './templates/web-ui.js'
import { generateWebUiSourceFiles } from './templates/web-ui-sources.js'
import { generateWorkersFiles } from './templates/workers.js'

const SOURCE_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../..',
)

// The libraries' checkouts, side by side: a clone of this repository alone
// has none, and what compares against them shows as skipped, never as passed.
const HAS_SOURCE_ROOT = existsSync(
  resolve(SOURCE_ROOT, 'nestjs-server/package.json'),
)

const SCOPE = '@acme'

/** The manifest fields a package is declared by, as `create` composes them. */
function declared(set: PackageSet, workspace: readonly string[]) {
  const linked = (names: readonly string[]) =>
    Object.fromEntries(
      names.map((name) => [
        name,
        'file:…',
      ]),
    )

  return {
    dependencies: {
      ...Object.fromEntries(
        workspace.map((name) => [
          `${SCOPE}/${name}`,
          'workspace:*',
        ]),
      ),
      ...set.dependencies,
      ...linked(set.turystack),
    },
    devDependencies: {
      ...set.devDependencies,
      ...linked(set.turystackDev),
    },
  }
}

const database = declared(withAuditPeer(DATABASE_PACKAGE), [])
const iam = declared(withAuditPeer(IAM_PACKAGE), [
  'database',
  'oauth-clients',
])
const audit = declared(AUDIT_PACKAGE, [
  'database',
  'iam',
])
const api = declared(apiPackageOf(DEFAULT_FEATURES), [
  'audit',
  'brand',
  'database',
  'iam',
  'oauth-clients',
])
const domain = declared(DOMAIN_PACKAGE, [])
const orchestration = declared(withAuditPeer(ORCHESTRATION_PACKAGE), [
  'iam',
  'orders',
])

/** The contract, written into the domain and the API (`PRJ-6`). */
const contract = generateContractFiles({
  audiences: [
    'console',
    'backoffice',
  ],
  features: DEFAULT_FEATURES,
  locales: [
    'en',
    'pt-br',
  ],
  project: 'acme',
  scope: SCOPE,
})

/** Each generated backend package: its files and what its manifest declares. */
const PACKAGES: [
  string,
  GeneratedFiles,
  ReturnType<typeof declared>,
][] = [
  [
    'packages/database',
    generateDatabaseFiles({
      baseLocale: 'en',
      databaseName: 'acme',
      features: DEFAULT_FEATURES,
      project: 'acme',
      scope: SCOPE,
      ...database,
    }),
    database,
  ],
  [
    'domains/iam',
    {
      ...generateIamFiles({
        features: DEFAULT_FEATURES,
        scope: SCOPE,
        ...iam,
      }),
      ...contract.domain,
    },
    iam,
  ],
  [
    'apps/api',
    {
      ...generateApiFiles({
        audiences: [
          'console',
          'backoffice',
        ],
        baseLocale: 'en',
        features: DEFAULT_FEATURES,
        instance: 54_321,
        locales: [
          'en',
          'pt-br',
        ],
        name: 'api',
        project: 'acme',
        scope: SCOPE,
        ...api,
      }),
      ...contract.api,
      // What `add audience` writes into the same package later.
      ...generateAudienceApiFiles('partner', SCOPE, DEFAULT_FEATURES),
    },
    api,
  ],
  [
    'domains/orders (add domain)',
    generateDomainFiles({
      options: {
        entity: 'product',
        idPrefix: 'prd',
        install: false,
        name: 'orders',
        workingDirectory: '/',
      },
      scope: SCOPE,
      ...domain,
    }),
    domain,
  ],
  [
    'domains/audit',
    generateAuditFiles({
      features: DEFAULT_FEATURES,
      scope: SCOPE,
      ...audit,
    }),
    audit,
  ],
  [
    'domains/~orchestration (add flow)',
    {
      ...generateOrchestrationFiles({
        domains: [
          'iam',
          'orders',
        ],
        scope: SCOPE,
        ...orchestration,
      }),
      ...generateFlowFiles({
        context: 'order',
        operation: 'create-order',
        operations: [
          {
            className: 'GetOrganizationUseCase',
            domain: 'iam',
            field: 'getOrganizationUseCase',
            reads: true,
            takesOptions: true,
          },
          {
            className: 'CreateOrderUseCase',
            domain: 'orders',
            field: 'createOrderUseCase',
            reads: false,
            takesOptions: true,
          },
        ],
        scope: SCOPE,
      }),
    },
    orchestration,
  ],
]

/** Every package some generated backend package declares. */
const WORKSPACE: ReadonlySet<string> = new Set(
  PACKAGES.flatMap(([, , manifest]) => [
    ...Object.keys(manifest.dependencies),
    ...Object.keys(manifest.devDependencies),
  ]),
)

const BUILTINS = new Set(builtinModules)

/** The package a bare specifier names: `@a/b/c` is `@a/b`, `a/b` is `a`. */
function isLocalOrBuiltin(specifier: string): boolean {
  const relativeImport = specifier.startsWith('.')

  if (relativeImport) {
    return true
  }

  const aliased = specifier.startsWith('@/')

  if (aliased) {
    return true
  }

  const nodeScheme = specifier.startsWith('node:')

  if (nodeScheme) {
    return true
  }

  return BUILTINS.has(specifier.split('/')[0] ?? '')
}

function packageOf(specifier: string): string | undefined {
  const localOrBuiltin = isLocalOrBuiltin(specifier)

  if (localOrBuiltin) {
    return undefined
  }

  const parts = specifier.split('/')
  const scoped = specifier.startsWith('@')

  return scoped ? `${parts[0]}/${parts[1]}` : (parts[0] ?? specifier)
}

/** Every package a generated TypeScript file imports, by file. */
function importsOf(files: GeneratedFiles): Map<string, string[]> {
  const found = new Map<string, string[]>()

  for (const [path, source] of Object.entries(files)) {
    const typescriptFile = /\.(ts|tsx|mts)$/u.test(path)

    if (!typescriptFile) {
      continue
    }

    for (const match of source.matchAll(
      /(?:\bfrom\s+|\bimport\s*\(?\s*)'([^']+)'/gu,
    )) {
      const name = packageOf(match[1] ?? '')

      if (name) {
        found.set(name, [
          ...(found.get(name) ?? []),
          path,
        ])
      }
    }
  }

  return found
}

type Manifest = {
  peerDependencies?: Record<string, string>
  peerDependenciesMeta?: Record<
    string,
    {
      optional?: boolean
    }
  >
}

/**
 * `tsc` emits `@/…` as it was written and Node cannot resolve it, so every
 * package that is imported through its `dist` rewrites the alias when it
 * builds. `domain-build.test.ts` proves one on a real build.
 */
describe('a generated package that writes @/ imports', () => {
  const buildable: [
    string,
    GeneratedFiles,
    Readonly<Record<string, string>>,
  ][] = [
    ...PACKAGES.map(
      ([name, files, manifest]): [
        string,
        GeneratedFiles,
        Readonly<Record<string, string>>,
      ] => [
        name,
        files,
        manifest.devDependencies,
      ],
    ),
    [
      'packages/oauth-clients',
      generateOAuthClientsFiles({
        baseLocale: 'en',
        clients: [],
        dependencies: {},
        devDependencies: {},
        features: DEFAULT_FEATURES,
        locales: [
          'en',
        ],
        scope: SCOPE,
      }),
      OAUTH_CLIENTS_DEV,
    ],
  ]

  it.each(buildable)('%s rewrites them when it builds', (_, files, dev) => {
    const written = Object.entries(files).some(([path, source]) => {
      const sourceFile = /^src\/.+\.tsx?$/u.test(path)

      if (!sourceFile) {
        return false
      }

      return /from '@\//u.test(source)
    })
    const { scripts } = JSON.parse(files['package.json'] ?? '{}') as {
      scripts: Record<string, string>
    }

    if (!written) {
      return
    }

    expect(scripts.build).toMatch(/&& tsc-alias -p tsconfig\.build\.json$/u)
    expect(dev).toHaveProperty('tsc-alias')
    // On its own, for the root `typecheck`: its `tsc -b` emits what changed.
    expect(scripts.alias).toBe('tsc-alias -p tsconfig.build.json')
  })
})

describe('a generated backend package', () => {
  /**
   * An import nobody declared resolves today through a neighbour's
   * `node_modules` — hoisted, or a peer pnpm auto-installed — and fails the
   * day the neighbour stops pulling it in.
   */
  it.each(PACKAGES)(
    '%s declares every package its source imports',
    (_, files, manifest) => {
      const all = {
        ...manifest.dependencies,
        ...manifest.devDependencies,
      }
      const undeclared = [
        ...importsOf(files),
      ]
        .filter(([name]) => !(name in all))
        .map(([name, paths]) => `${name} ← ${paths[0]}`)

      expect(undeclared).toEqual([])
    },
  )

  /**
   * A required peer nobody declared is auto-installed from the registry, and a
   * `file:` library is then copied once per peer set: `domains/iam` without
   * `@nestjs/core`, `reflect-metadata` and `superjson`, and `packages/database`
   * without any `@nestjs/*`, were each resolved apart from the API's copies.
   */
  it.skipIf(!HAS_SOURCE_ROOT).each(PACKAGES)(
    '%s declares every required peer of the Turystack libraries it links',
    async (_, __, manifest) => {
      const all: Record<string, string> = {
        ...manifest.dependencies,
        ...manifest.devDependencies,
      }
      const missing: string[] = []

      for (const name of Object.keys(all)) {
        const entry = TURYSTACK_PACKAGES[name]

        if (!entry) {
          continue
        }

        const library = JSON.parse(
          await readFile(
            resolve(SOURCE_ROOT, entry.directory, 'package.json'),
            'utf8',
          ),
        ) as Manifest

        for (const peer of Object.keys(library.peerDependencies ?? {})) {
          if (
            !library.peerDependenciesMeta?.[peer]?.optional &&
            !(peer in all)
          ) {
            missing.push(`${name} → ${peer}`)
          }
        }
      }

      expect(missing).toEqual([])
    },
  )

  /**
   * An optional peer is not auto-installed, but pnpm still resolves it from
   * each importer: a library linked by two packages, one that declares the
   * peer and one that does not, is copied twice. \`domains/iam\` linked
   * \`@turystack/nestjs-context\` without the logger the API declares, and
   * the API ended up with two \`ContextModule\` classes. An optional peer that
   * some package of the repository declares is declared by every package
   * linking a library that asks for it; one nobody declares stays out.
   */
  it.skipIf(!HAS_SOURCE_ROOT).each(PACKAGES)(
    '%s declares every optional peer of its libraries that the repository has',
    async (_, __, manifest) => {
      const all: Record<string, string> = {
        ...manifest.dependencies,
        ...manifest.devDependencies,
      }
      const missing: string[] = []

      for (const name of Object.keys(all)) {
        const entry = TURYSTACK_PACKAGES[name]

        if (!entry) {
          continue
        }

        const library = JSON.parse(
          await readFile(
            resolve(SOURCE_ROOT, entry.directory, 'package.json'),
            'utf8',
          ),
        ) as Manifest

        for (const peer of Object.keys(library.peerDependencies ?? {})) {
          const optional = library.peerDependenciesMeta?.[peer]?.optional

          if (!optional) {
            continue
          }

          const inWorkspace = WORKSPACE.has(peer)

          if (inWorkspace && !(peer in all)) {
            missing.push(`${name} → ${peer}`)
          }
        }
      }

      expect(missing).toEqual([])
    },
  )

  /**
   * `InferExceptionCodes` reads a record of modules; over the one module of
   * `iamExceptions` it is `never`, and `IamExceptionCode` kept only the guards'
   * two codes. The catalogue is typed from the one module, and no project test
   * proves a type again (TST-14): the E2E answers each code.
   */
  it('types the iam codes from its one module, and ships no catalogue test', () => {
    const files = PACKAGES[1]?.[1] ?? {}
    const catalogue = files['src/support/iam.exceptions.ts'] ?? ''

    expect(catalogue).toContain('| InferCreateExceptions<typeof iamExceptions>')
    expect(catalogue).not.toMatch(/InferExceptionCodes</u)
    expect(files).not.toHaveProperty([
      'src/support/iam.exceptions.test.ts',
    ])
  })

  it('registers the logger in the API, with the package declared', () => {
    const files = PACKAGES[2]?.[1] ?? {}

    expect(importsOf(files).get('@turystack/nestjs-logger')).toEqual([
      'src/modules/platform/logger.module.ts',
    ])
    expect(api.dependencies).toHaveProperty('@turystack/nestjs-logger')
  })
})

/**
 * One project per line, as `<question>=<answer>`. Together they hold every
 * pair of features the answers can reach, each on and off: a template asks two
 * of them to import a name and another two to use it, and only the project
 * where the two disagree shows it. A line for a defect found is added, never
 * traded for another.
 */
const FORMS = [
  'tenancy=users contact=email other_contact=none email_code=later sign_in=microsoft customer_entry=both invite_channels=email channels=email,in_app idempotency_store=redis',
  'tenancy=workspaces contact=phone other_contact=none phone_code=before sign_in=password,google,phone_code,apple,facebook organization_entry=invite invite_channels=whatsapp,link invite_scope=organization channels=whatsapp,realtime audit=no hosting=serverless locales=pt-br,en content_translation=yes translation_provider=gemini',
  'tenancy=users contact=both email_code=before phone_code=before sign_in=password recovery=both customer_entry=self invite_channels=email,whatsapp,link invite_send=choose channels=email,in_app,whatsapp audit=no',
  'tenancy=workspaces contact=email other_contact=none email_code=before sign_in=password,email_code,microsoft,facebook organization_entry=self invite_channels=email invite_scope=workspaces channels=email,realtime hosting=serverless locales=pt-br,en content_inputs=yes',
  'tenancy=users contact=phone other_contact=none phone_code=none sign_in=microsoft customer_entry=team invite_channels=link channels= idempotency_store=redis hosting=serverless locales=pt-br,en content_inputs=yes',
  'tenancy=users contact=both email_code=none phone_code=before sign_in=password,google,email_code,apple,microsoft customer_entry=both invite_channels=whatsapp channels=email,whatsapp,realtime email_provider=smtp locales=pt-br,en content_translation=yes translation_provider=gemini',
  'tenancy=workspaces contact=email other_contact=optional email_code=none phone_code=none sign_in=apple,facebook organization_entry=invite invite_channels=link invite_scope=workspaces channels= audit=no idempotency_store=redis locales=pt-br,en content_translation=yes translation_provider=openai',
  'tenancy=users contact=email other_contact=optional email_code=before phone_code=before sign_in=email_code,phone_code customer_entry=team invite_channels=email channels=email,in_app,whatsapp audit=no hosting=serverless locales=pt-br,en content_inputs=yes',
  'tenancy=workspaces contact=email other_contact=optional email_code=before phone_code=before sign_in=google,microsoft,facebook organization_entry=invite invite_channels=email,whatsapp invite_send=choose invite_scope=workspaces channels=email,in_app,whatsapp,realtime email_provider=smtp audit=no idempotency_store=redis hosting=serverless',
  'tenancy=users contact=phone other_contact=optional email_code=later phone_code=before sign_in=password,email_code,phone_code,microsoft,facebook recovery=both customer_entry=both invite_channels=email channels=email,whatsapp,realtime audit=no',
  'tenancy=workspaces contact=email other_contact=none email_code=later sign_in=password organization_entry=self invite_channels=email invite_scope=organization channels=email,realtime email_provider=smtp audit=no hosting=serverless',
  'tenancy=workspaces contact=phone other_contact=none phone_code=before sign_in=phone_code,apple organization_entry=self invite_channels=whatsapp invite_scope=workspaces channels=in_app,whatsapp idempotency_store=redis hosting=serverless',
  'tenancy=workspaces contact=email other_contact=optional email_code=before phone_code=before sign_in=password,phone_code recovery=both organization_entry=invite invite_channels=whatsapp invite_scope=workspaces channels=email,whatsapp,realtime email_provider=smtp locales=pt-br,en content_translation=yes translation_provider=gemini',
  'tenancy=users contact=both email_code=later phone_code=before sign_in=phone_code customer_entry=both invite_channels=email,whatsapp,link invite_send=choose channels=email,in_app,whatsapp,realtime audit=no locales=pt-br,en content_inputs=no',
  'tenancy=organizations contact=both email_code=before phone_code=none sign_in=google,microsoft,facebook organization_entry=invite invite_channels=email channels=email,in_app,whatsapp,realtime email_provider=smtp audit=no locales=pt-br,en content_translation=yes translation_provider=anthropic',
  'tenancy=users contact=both email_code=before phone_code=before sign_in=google,phone_code,apple customer_entry=both invite_channels=email,whatsapp,link invite_send=choose channels=email,in_app,whatsapp email_provider=smtp idempotency_store=redis hosting=serverless locales=pt-br,en content_inputs=yes',
  'tenancy=users contact=email other_contact=none email_code=none sign_in=google,facebook customer_entry=both invite_channels=link channels=realtime hosting=serverless',
  'tenancy=users contact=email other_contact=optional email_code=later phone_code=before sign_in=password,google,email_code,apple,microsoft,facebook recovery=both customer_entry=both invite_channels=link channels=email,whatsapp,realtime email_provider=smtp audit=no idempotency_store=redis',
  'tenancy=users contact=both email_code=none phone_code=before sign_in=apple customer_entry=team invite_channels=link channels=email,in_app,whatsapp,realtime email_provider=smtp audit=no idempotency_store=redis hosting=serverless locales=pt-br,en content_translation=yes translation_provider=anthropic',
  'tenancy=users contact=phone other_contact=optional email_code=before phone_code=before sign_in=password,email_code,phone_code recovery=both customer_entry=team invite_channels=email,whatsapp invite_send=choose channels=email,whatsapp,realtime idempotency_store=redis hosting=serverless',
  'tenancy=users contact=both email_code=later phone_code=before sign_in=password,phone_code,microsoft,facebook recovery=both customer_entry=both invite_channels=email channels=email,in_app,whatsapp idempotency_store=redis locales=pt-br,en content_translation=yes translation_provider=anthropic',
  'tenancy=workspaces contact=email other_contact=none email_code=none sign_in=apple organization_entry=invite invite_channels=email invite_scope=workspaces channels=email,realtime idempotency_store=redis locales=pt-br,en content_inputs=yes',
  'tenancy=users contact=phone other_contact=none phone_code=none sign_in=google,microsoft,facebook customer_entry=self invite_channels=link channels=',
  'tenancy=users contact=email other_contact=optional email_code=before phone_code=before sign_in=phone_code,facebook customer_entry=both invite_channels=email channels=email,in_app,whatsapp email_provider=smtp audit=no idempotency_store=redis hosting=serverless',
  'tenancy=organizations contact=email other_contact=optional email_code=none phone_code=before sign_in=password organization_entry=self invite_channels=whatsapp channels=whatsapp idempotency_store=redis hosting=serverless',
  'tenancy=users contact=both email_code=later phone_code=before sign_in=password,apple recovery=phone customer_entry=both invite_channels=whatsapp channels=email,whatsapp,realtime audit=no idempotency_store=redis locales=pt-br,en content_inputs=yes',
  'tenancy=organizations contact=both email_code=none phone_code=before sign_in=google,email_code,facebook organization_entry=self invite_channels=whatsapp,link channels=email,in_app,whatsapp audit=no hosting=serverless locales=pt-br,en content_translation=yes translation_provider=gemini',
  'tenancy=users contact=email other_contact=optional email_code=later phone_code=before sign_in=password,apple,facebook recovery=phone customer_entry=team invite_channels=email channels=email,in_app,whatsapp,realtime email_provider=smtp locales=pt-br,en content_inputs=yes',
  'tenancy=workspaces contact=email other_contact=none email_code=none sign_in=apple organization_entry=self invite_channels=link invite_scope=organization channels= idempotency_store=redis',
  'tenancy=workspaces contact=both email_code=before phone_code=none sign_in=password,google,email_code organization_entry=invite invite_channels=email,link invite_scope=organization channels=email,in_app email_provider=smtp audit=no idempotency_store=redis',
  'tenancy=workspaces contact=phone other_contact=none phone_code=before sign_in=password organization_entry=self invite_channels=link invite_scope=workspaces channels=in_app,whatsapp audit=no idempotency_store=redis locales=pt-br,en content_translation=yes translation_provider=gemini',
  'tenancy=workspaces contact=both email_code=later phone_code=before sign_in=google,phone_code,apple,microsoft,facebook organization_entry=self invite_channels=email,whatsapp,link invite_send=choose invite_scope=workspaces channels=email,whatsapp email_provider=smtp audit=no locales=pt-br,en content_translation=yes translation_provider=anthropic',
  'tenancy=users contact=phone other_contact=optional email_code=later phone_code=none sign_in=password,google,microsoft customer_entry=both invite_channels=link channels=email,in_app,realtime idempotency_store=redis',
  'tenancy=users contact=email other_contact=none email_code=before sign_in=google,email_code,microsoft customer_entry=self invite_channels=email channels=email,realtime locales=pt-br,en content_translation=yes translation_provider=openai',
  'tenancy=users contact=email other_contact=optional email_code=none phone_code=before sign_in=microsoft,facebook customer_entry=both invite_channels=link channels=whatsapp audit=no',
  'tenancy=users contact=both email_code=later phone_code=before sign_in=phone_code customer_entry=both invite_channels=email,whatsapp invite_send=choose channels=email,in_app,whatsapp idempotency_store=redis hosting=serverless',
  'tenancy=users contact=email other_contact=optional email_code=none phone_code=none sign_in=google customer_entry=team invite_channels=link channels= audit=no locales=pt-br,en content_inputs=yes',
  'tenancy=organizations contact=both email_code=later sign_in=phone_code',
  'tenancy=organizations contact=both sign_in=google invite_channels=whatsapp',
  'tenancy=organizations',
  'tenancy=workspaces',
  'tenancy=users',
  'tenancy=organizations apps=console',
  'tenancy=organizations apps=backoffice organization_entry=invite',
  'tenancy=organizations other_apps=management channels=email,in_app,push',
  'tenancy=workspaces other_apps=management contact=phone channels=push,realtime',
]

function answersOf(form: string): Partial<Answers> {
  return Object.fromEntries(
    form.split(' ').map((entry) => {
      const [id = '', value = ''] = entry.split('=')
      const many = questionOf(id as QuestionId).kind === 'many'

      return [
        id,
        many ? value.split(',').filter(Boolean) : value,
      ]
    }),
  )
}

/** Each answer a question may have in place of the given one: another option, or one more or one less of many. */
function answersInstead(id: QuestionId, given: Partial<Answers>): unknown[] {
  const { kind, options = [] } = questionOf(id)

  if (kind === 'one') {
    return [
      ...options,
    ]
  }

  if (kind !== 'many') {
    return []
  }

  const picked = viewOf(given).get(id) as string[]

  return options.map((option) =>
    picked.includes(option)
      ? picked.filter((entry) => entry !== option)
      : [
          ...picked,
          option,
        ],
  )
}

/**
 * The projects one answer away from FORMS where the feature is the other way
 * round, each with whether `create` warns that it does not follow that answer.
 */
function variationsOf(feature: Feature) {
  return FORMS.flatMap((form) => {
    const given = answersOf(form)
    const known = notBuiltYet(given)
    const usual = featuresOf(given).has(feature)

    return QUESTIONS.flatMap(({ id }) =>
      answersInstead(id, given)
        .map((answer) => ({
          ...given,
          [id]: answer,
        }))
        .filter(
          (answers) =>
            problemsOf(answers).length === 0 &&
            featuresOf(answers).has(feature) !== usual,
        )
        .map((answers) => ({
          answers,
          warned: notBuiltYet(answers).some(
            (question) => !known.includes(question),
          ),
        })),
    )
  })
}

/** The packages of a project that hold TypeScript, as `create` writes them. */
function packagesOf(answers: Partial<Answers>): Record<string, GeneratedFiles> {
  const features = featuresOf(answers)
  const locales = answers.locales ?? [
    'pt-br',
  ]
  const audiences = audiencesOf(features)
  const context = {
    baseLocale: locales[0] ?? 'pt-br',
    dependencies: {},
    devDependencies: {},
    features,
    locales,
    project: 'acme',
    scope: SCOPE,
  }
  const contractFiles = generateContractFiles({
    ...context,
    audiences,
  })
  const app = (name: string, kind: 'audience' | 'auth') =>
    generateWebFiles({
      ...context,
      apiBaseUrl: 'http://localhost:3000',
      audience: name,
      domains: [],
      kind,
      name,
    })

  return {
    'apps/api': {
      ...generateApiFiles({
        ...context,
        audiences,
        instance: 1,
        name: 'api',
      }),
      ...contractFiles.api,
    },
    'apps/auth': app('auth', 'auth'),
    'apps/workers': generateWorkersFiles({
      ...context,
      instance: 1,
    }),
    ...Object.fromEntries(
      productAppsOf(features).map(({ name }) => [
        `apps/${name}`,
        app(name, 'audience'),
      ]),
    ),
    'domains/iam': {
      ...generateIamFiles(context),
      ...contractFiles.domain,
    },
    ...(features.has('audit')
      ? {
          'domains/audit': generateAuditFiles(context),
        }
      : {}),
    'packages/brand': generateBrandFiles({
      ...context,
      brand: {
        color: '#14161B',
        product: 'Acme',
      },
    }),
    'packages/database': generateDatabaseFiles({
      ...context,
      databaseName: 'acme',
    }),
    'packages/events': generateEventsFiles(context),
    'packages/oauth-clients': generateOAuthClientsFiles({
      ...context,
      clients: productAppsOf(features).map((client) => ({
        ...client,
        callbackPath: '/callback',
      })),
    }),
    'packages/web-ui': generateWebUiFiles({
      ...context,
      peerDependencies: {},
      sources: generateWebUiSourceFiles(context),
    }),
  }
}

const ROOT = '/project'
const CONFIG = `${ROOT}/tsconfig.json`

/** What stands for every package that is not of the project: nothing is installed here. */
const EXTERNAL = `${ROOT}/external.ts`

const NODE_GLOBALS = `declare const Buffer: any
declare const process: any
type Buffer = any
declare namespace NodeJS {
  type ErrnoException = any
  type ProcessEnv = any
  type Signals = any
  type Timeout = any
}
`

/** The source a package's `exports` entry is built from. */
function sourceOf(entry: string | Record<string, string>): string {
  const target =
    typeof entry === 'string' ? entry : (entry.development ?? entry.default)

  return (target ?? '')
    .replace(/^\.\//u, '')
    .replace(/^dist\//u, 'src/')
    .replace(/\.js$/u, '')
}

/**
 * The packages as one program. `@/` means another folder in each of them, so
 * it is written `#<package>/` here, and `@acme/<package>` leads to its source.
 */
function programOf(
  packages: Readonly<Record<string, GeneratedFiles>>,
): Map<string, string> {
  const files = new Map([
    [
      EXTERNAL,
      'export {}',
    ],
    [
      `${ROOT}/node.d.ts`,
      NODE_GLOBALS,
    ],
  ])
  const paths: Record<string, string[]> = {
    '*': [
      './external.ts',
    ],
    [`${SCOPE}/*`]: [
      './missing/*',
    ],
  }

  for (const [directory, sources] of Object.entries(packages)) {
    const name = directory.split('/').at(-1)
    const manifest = JSON.parse(sources['package.json'] ?? '{}') as {
      exports?: Record<string, string | Record<string, string>>
    }

    paths[`#${name}/*`] = [
      `./${directory}/src/*`,
    ]

    for (const [subpath, entry] of Object.entries(manifest.exports ?? {})) {
      paths[`${SCOPE}/${name}${subpath.slice(1)}`] = [
        `./${directory}/${sourceOf(entry)}`,
      ]
    }

    for (const [path, source] of Object.entries(sources)) {
      if (/\.tsx?$|^src\/.+\.json$/u.test(path)) {
        files.set(
          `${ROOT}/${directory}/${path}`,
          source.replaceAll("'@/", `'#${name}/`),
        )
      }
    }
  }

  files.set(
    CONFIG,
    JSON.stringify({
      compilerOptions: {
        allowImportingTsExtensions: true,
        experimentalDecorators: true,
        jsx: 'preserve',
        lib: [
          'es2023',
          'dom',
          'dom.iterable',
        ],
        module: 'esnext',
        moduleDetection: 'force',
        moduleResolution: 'bundler',
        noEmit: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
        paths,
        resolveJsonModule: true,
        strict: false,
        target: 'es2023',
        types: [],
      },
      files: [
        ...files.keys(),
      ].filter((path) => /\.tsx?$/u.test(path)),
    }),
  )

  return files
}

/** A name nobody declares, one declared twice, and a type read as a value. */
const WRONG_NAME = new Set([
  1361,
  2300,
  2304,
  2451,
  2503,
  2552,
  2693,
  18_004,
])

/** An import, a local, a parameter or a private member nobody reads. */
const UNUSED = new Set([
  6133,
  6138,
  6192,
  6196,
  6198,
  6199,
])

/** A module that is not there, or does not publish the name. */
const WRONG_IMPORT = new Set([
  2305,
  2307,
  2459,
  2614,
  2724,
])

/** Written by the project's own generators, after `create`. */
const WRITTEN_LATER = /~sdk\/|routeTree\.gen/u

/**
 * TypeScript itself over a project held in memory. Between two projects only
 * the files that differ are read again.
 */
class ProjectCompiler {
  private readonly api: API
  private files = new Map<string, string>()
  private directories = new Set<string>()
  private snapshot: Snapshot | undefined

  constructor() {
    this.api = new API({
      cwd: '/',
      fs: {
        directoryExists: (path) => this.directories.has(path),
        // One in every folder ends the climb for the nearest manifest, which costs more than the check.
        fileExists: (path) =>
          path.endsWith('/package.json') || this.files.has(path),
        getAccessibleEntries: () => ({
          directories: [],
          files: [],
        }),
        readFile: (path) => {
          if (path.endsWith('/package.json')) {
            return '{}'
          }

          return (
            this.files.get(path) ?? (path.startsWith(ROOT) ? null : undefined)
          )
        },
        realpath: (path) => path,
      },
    })
  }

  close() {
    this.api.close()
  }

  /** `<file>:<line> <what is wrong>`, for the names and the imports alone: without the libraries, a type says nothing. */
  problemsIn(packages: Readonly<Record<string, GeneratedFiles>>): string[] {
    const { program } = this.open(programOf(packages))
    const owned = Object.keys(packages).map((path) => path.split('/').at(-1))
    const local = new RegExp(
      `['"](?:#|${SCOPE}/(?:${owned.join('|')})\\b)`,
      'u',
    )

    return [
      ...program.getSyntacticDiagnostics(),
      ...program.getSemanticDiagnostics().filter(({ code, text }) => {
        if (WRONG_IMPORT.has(code)) {
          return local.test(text) && !WRITTEN_LATER.test(text)
        }

        return WRONG_NAME.has(code) || UNUSED.has(code)
      }),
    ].map(({ fileName = '', pos, text }) => {
      const line = (this.files.get(fileName) ?? '')
        .slice(0, pos)
        .split('\n').length

      return `${fileName.slice(ROOT.length + 1)}:${line} ${text.replaceAll(/#[\w-]+\//gu, '@/')}`
    })
  }

  private open(files: Map<string, string>) {
    const before = this.files
    const paths = [
      ...files.keys(),
    ]

    this.files = files
    this.directories = new Set(
      paths.flatMap((path) =>
        path
          .split('/')
          .slice(0, -1)
          .map((_, index, parts) => parts.slice(0, index + 1).join('/') || '/'),
      ),
    )

    const snapshot = this.api.updateSnapshot(
      this.snapshot
        ? {
            fileChanges: {
              changed: paths.filter(
                (path) =>
                  before.has(path) && before.get(path) !== files.get(path),
              ),
              created: paths.filter((path) => !before.has(path)),
              deleted: [
                ...before.keys(),
              ].filter((path) => !files.has(path)),
            },
          }
        : {
            openProjects: [
              CONFIG,
            ],
          },
    )

    this.snapshot?.dispose()
    this.snapshot = snapshot

    const project = snapshot.getProject(CONFIG)

    if (!project) {
      throw new Error('TypeScript did not open the generated project.')
    }

    return project
  }
}

/**
 * The generated project has `noUnusedLocals`, and a name whose import another
 * condition holds does not compile: both show only in the project of whoever
 * answered that way.
 */
describe('the names of a generated project', () => {
  let compiler: ProjectCompiler

  beforeAll(() => {
    compiler = new ProjectCompiler()
  })

  afterAll(() => {
    compiler.close()
  })

  it.each(FORMS)(
    'are imported, published and used: %s',
    (form) => {
      expect(compiler.problemsIn(packagesOf(answersOf(form)))).toEqual([])
    },
    60_000,
  )

  it('are reported when they are not', () => {
    const problems = compiler.problemsIn({
      'apps/api': {
        'package.json': '{}',
        'src/main.tsx': `import { Order, Refund } from '@acme/orders'

export const page = <Page order={{} as Order & Refund} />
`,
      },
      'domains/orders': {
        'package.json': JSON.stringify({
          exports: {
            '.': './dist/index.js',
          },
        }),
        'src/index.ts': "export type { Order } from '@/order.js'\n",
        'src/invoice.ts': 'export const Bill = 1\n',
        'src/order.ts': `import { omit, pick } from '@turystack/utils'

import { Gone } from '@/gone.js'
import { Invoice } from '@/invoice.js'

export type Order = Customer & typeof Gone & typeof Invoice

export const orderOf = pick
`,
      },
    })

    expect(problems.sort()).toEqual([
      `apps/api/src/main.tsx:1 Module '"@acme/orders"' has no exported member 'Refund'.`,
      "apps/api/src/main.tsx:3 Cannot find name 'Page'. Did you mean 'page'?",
      "domains/orders/src/order.ts:1 'omit' is declared but its value is never read.",
      "domains/orders/src/order.ts:3 Cannot find module '@/gone.js' or its corresponding type declarations.",
      `domains/orders/src/order.ts:4 Module '"@/invoice.js"' has no exported member 'Invoice'.`,
      "domains/orders/src/order.ts:6 Cannot find name 'Customer'.",
    ])
  })

  it('come from answers that fit together', () => {
    for (const form of FORMS) {
      const answers = answersOf(form)

      expect(problemsOf(answers), form).toEqual([])
      expect(() => assertAnswersFit(answers), form).not.toThrow()
    }
  })

  it('come from projects with and without every feature', () => {
    const projects = FORMS.map((form) => featuresOf(answersOf(form)))
    const constant = FEATURES.filter(
      (feature) =>
        projects.every((features) => features.has(feature)) ||
        !projects.some((features) => features.has(feature)),
    )

    for (const feature of constant) {
      const flipped = variationsOf(feature)

      expect(flipped, `${feature} never changes`).not.toEqual([])
      expect(
        flipped.filter(({ warned }) => !warned).map(({ answers }) => answers),
        `${feature} needs a line in FORMS`,
      ).toEqual([])
    }
  })
})

/** What each class of the domain injects. */
function injectionsOf(files: GeneratedFiles): Map<string, string[]> {
  return new Map(
    Object.entries(files).flatMap(([path, source]) => {
      const name = /export class (\w+)/u.exec(source)?.[1]
      const isSource = /^src\/.*(?<!\.test)\.ts$/u.test(path)

      return name === undefined || !isSource
        ? []
        : [
            [
              name,
              [
                ...source.matchAll(/@Inject\((\w+)\)/gu),
              ].map(([, injected = '']) => injected),
            ] as const,
          ]
    }),
  )
}

/** The domain's classes a list leaves out, though what it registers injects them. */
function missingIn(body: string, injectedBy: Map<string, string[]>): string[] {
  const named = new Set(body.match(/\w+/gu) ?? [])
  const registered = [
    ...body.matchAll(/^\s*(\w+),?$/gmu),
  ].map(([, name = '']) => name)

  return [
    ...new Set(registered.flatMap((name) => injectedBy.get(name) ?? [])),
  ].filter((name) => injectedBy.has(name) && !named.has(name))
}

/** Of a list of the domain's own providers: the application would not boot. */
function leftOutOf(files: GeneratedFiles, list: string): string[] {
  const body =
    new RegExp(`export const ${list} = \\[([^\\]]*)\\]`, 'u').exec(
      files['src/support/iam.providers.ts'] ?? '',
    )?.[1] ?? ''

  expect(body, list).toMatch(/\w/u)

  return missingIn(body, injectionsOf(files))
}

/** Of the lists a domain's tests register on their own: the test would not start. */
function leftOutOfTests(files: GeneratedFiles): string[] {
  const injectedBy = injectionsOf(files)

  return Object.entries(files)
    .filter(([path]) => path.endsWith('.test.ts'))
    .flatMap(([path, source]) =>
      [
        ...source.matchAll(/providers: \[(.*?)\n\s*\]/gsu),
      ].flatMap(([, body = '']) =>
        missingIn(body, injectedBy).map((name) => `${path} ${name}`),
      ),
    )
}

describe('the providers of the generated IAM', () => {
  it.each(FORMS)('hold every class they inject: %s', (form) => {
    const files = packagesOf(answersOf(form))['domains/iam'] ?? {}

    expect(leftOutOf(files, 'iamProviders')).toEqual([])
    expect(leftOutOf(files, 'iamNotificationProviders')).toEqual([])
    expect(leftOutOfTests(files)).toEqual([])
  })

  it('are reported when a test leaves one out', () => {
    const path = 'src/use-cases/order/list-orders/list-orders.test.ts'

    expect(
      leftOutOfTests({
        [path]: 'providers: [\n  ListOrdersUseCase,\n]',
        'src/count.ts': 'export class CountOrdersUseCase {}',
        'src/list.ts':
          'export class ListOrdersUseCase { @Inject(CountOrdersUseCase) }',
      }),
    ).toEqual([
      `${path} CountOrdersUseCase`,
    ])
  })

  it('are reported when one is left out', () => {
    const files = packagesOf(answersOf('tenancy=users'))['domains/iam'] ?? {}
    const providers = files['src/support/iam.providers.ts'] ?? ''

    expect(
      leftOutOf(
        {
          ...files,
          'src/support/iam.providers.ts': providers.replaceAll(
            /^ {2}GetUserUseCase,$/gmu,
            '',
          ),
        },
        'iamProviders',
      ),
    ).toEqual([
      'GetUserUseCase',
    ])
  })
})
