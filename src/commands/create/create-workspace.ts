import { randomBytes } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { log, note, outro } from '@clack/prompts'

import { translationEnvNames } from '../../workspace/env-names.js'
import { formatDirectory, resolveBiomeConfig } from '../../workspace/format.js'
import {
  assertDirectoryAvailable,
  FOLDER_KEEPER,
  type GeneratedFiles,
  writeFiles,
} from '../../workspace/fs.js'
import { pickInstance } from '../../workspace/instance.js'
import { marketOf } from '../../workspace/market.js'
import {
  databaseName,
  validateName,
  workspaceScope,
} from '../../workspace/names.js'
import { registerOAuthClient } from '../../workspace/oauth-clients.js'
import { devUrl, PORTLESS_PORT } from '../../workspace/portless.js'
import { assertNoWorkspaceAbove } from '../../workspace/root.js'
import {
  generateMigrations,
  generatePipeline,
  generateSdk,
  installWorkspace,
} from '../../workspace/run.js'
import { step } from '../../workspace/status.js'
import {
  resolvePackageSource,
  turystackOverrides,
  turystackSpecs,
} from '../../workspace/turystack.js'
import { audienceCopyOf } from '../add/audience/audience-copy.js'
import { planAudience } from '../add/audience/write-audience.js'
import { runSkills } from '../skills/index.js'
import { type AgentTarget, SKILL_IDS } from '../skills/types.js'
import {
  AI_LIBRARY,
  AUDIT_PACKAGE,
  apiPackageOf,
  BACKEND_PACKAGE_DEV,
  COMPANY_BACKOFFICE_TURYSTACK,
  DATABASE_PACKAGE,
  EVENTS_PACKAGE,
  IAM_PACKAGE,
  OAUTH_CLIENTS_DEV,
  OAUTH_CLIENTS_PEER,
  type PackageSet,
  REALTIME_PEERS,
  REDIS_PEERS,
  ROOT_DEV,
  ROOT_TURYSTACK,
  SMTP_PEERS,
  TEST_DEV,
  THEME_TURYSTACK,
  TRANSLATION_PEERS,
  WEB_APP_TURYSTACK,
  WEB_DEPENDENCIES,
  WEB_DEV,
  WEB_TEST_TURYSTACK,
  WEB_UI_DEPENDENCIES,
  WEB_UI_PACKAGE_DEV,
  WEB_UI_TURYSTACK,
  WORKERS_PACKAGE,
  withAuditPeer,
} from './dependencies.js'
import { viewOf } from './questions/answers.js'
import { detailedApps, isFolderOnly, writtenApps } from './questions/catalog.js'
import {
  type Features,
  featuresOf,
  translationProviderOf,
} from './questions/features.js'
import { ANSWERS_FILE, answersFileOf } from './questions/file.js'
import type { AppDetail } from './questions/types.js'
import { CUSTOMER_AUDIENCE, generateApiFiles } from './templates/api.js'
import { generateAuditFiles } from './templates/audit.js'
import { generateBlueprintFiles } from './templates/blueprint.js'
import { generateBrandFiles } from './templates/brand.js'
import { generateContractFiles } from './templates/contract.js'
import { generateDatabaseFiles } from './templates/database.js'
import { generateEventsFiles } from './templates/events.js'
import { generateIamFiles } from './templates/iam.js'
import { generateInfraFiles } from './templates/infra.js'
import { generateMobileUiFiles } from './templates/mobile-ui.js'
import { generateOAuthClientsFiles } from './templates/oauth-clients.js'
import { generatePipelineFiles } from './templates/pipeline.js'
import { generateThemeFiles } from './templates/theme.js'
import { CALLBACK_PATH, generateWebFiles } from './templates/web.js'
import { generateWebUiFiles } from './templates/web-ui.js'
import { generateWebUiSourceFiles } from './templates/web-ui-sources.js'
import { generateWorkersFiles, WORKERS_APP_NAME } from './templates/workers.js'
import { generateWorkspaceFiles } from './templates/workspace.js'
import type { CreateWorkspaceOptions } from './types.js'

const CLI_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../..',
)

/** A file only the Turystack source root has. */
const LOCAL_ROOT_MARKER = 'nestjs-server/package.json'

export const API_NAME = 'api'
export const AUTH_APP_NAME = 'auth'
export const BLUEPRINT_APP_NAME = 'blueprint'

/** The blueprint's folder: at the root, beside `apps/` — what the product does is not an app. */
export const BLUEPRINT_DIRECTORY = 'blueprint'

/**
 * The product applications a repository is born with.
 *
 * `console` is the organization's own surface, scoped to one organization;
 * `backoffice` is the operator's, and it reads across them. They are separate
 * applications rather than routes because a cross-tenant read must not share a
 * bundle, a route tree or a session shape with a tenant-scoped one.
 *
 * Each one also says how the auth application frames its sign-in — the
 * console, a product people sign up to, beside a brand panel; the backoffice,
 * an internal tool, as one centred card. Signing up through either founds an
 * organization with the person as its owner.
 */
export const PRODUCT_APPS = [
  {
    name: 'console',
    organizationKind: 'customer',
    signInLayout: 'split',
  },
  {
    name: 'backoffice',
    organizationKind: 'platform',
    signInLayout: 'centered',
  },
] as const

/** The same, when the data belongs to the person: the team's alone, as there is no company to manage. */
const USER_PRODUCT_APPS = [
  {
    name: 'backoffice',
    organizationKind: 'platform',
    signInLayout: 'centered',
  },
] as const

export function productAppsOf(features: Features) {
  return features.has('company') ? PRODUCT_APPS : USER_PRODUCT_APPS
}

/** What the API serves: without a company the customer too, before their app is written. */
export function audiencesOf(features: Features): string[] {
  return [
    ...(features.has('company')
      ? []
      : [
          CUSTOMER_AUDIENCE,
        ]),
    ...productAppsOf(features).map((app) => app.name),
  ]
}

/**
 * Builds a repository that authenticates on its first run.
 *
 * The order below is the dependency order, and every piece of it is there
 * because the previous one needs it: the catalogue before the domain that
 * raises from it, the database before the domain that stores in it, the client
 * registry before the API that validates against it, and the sign-in
 * application because an authorization flow with nowhere to sign in is a flow
 * that does not complete.
 */
/**
 * The files that have to exist before `pnpm install` can run, and only those.
 *
 * Everything else — the tsconfigs above all — is written after. A
 * `tsconfig.json` that says `extends: '@turystack/backend-config/…'` while
 * `node_modules` is still being installed is a resolution that genuinely fails,
 * and an editor watching the folder records that failure and does not retry
 * when the directory appears: the error then survives until the language server
 * is restarted, which is what made it look like a phantom.
 */
const DECLARES_DEPENDENCIES = [
  '.npmrc',
  'package.json',
  'pnpm-workspace.yaml',
]

function pick(files: GeneratedFiles, names: string[]): GeneratedFiles {
  return Object.fromEntries(
    Object.entries(files).filter(([name]) => names.includes(name)),
  )
}

function omit(files: GeneratedFiles, names: string[]): GeneratedFiles {
  return Object.fromEntries(
    Object.entries(files).filter(([name]) => !names.includes(name)),
  )
}

/**
 * What the person runs next. `pnpm build` is not optional here and used to be
 * missing. The API imports the domain packages by their published entry points,
 * which are `dist`, so on a repository nobody has built yet `pnpm dev` and
 * `pnpm database:seed` both stop at ERR_MODULE_NOT_FOUND on the first import. The seed
 * is not optional either: without it there are no roles and no permissions, so
 * the first account that signs up gets a session that can do nothing. The seed
 * boots the API's module, which refuses to start before `infra:local` made the bus.
 * Without the install, the workflows are not rendered either: the generator
 * is a dependency of the repository, run by `pnpm pipeline:generate`.
 */
export function createNextSteps(name: string, installed: boolean): string {
  return [
    `cd ${name}`,
    ...(installed
      ? []
      : [
          'pnpm install',
          'pnpm pipeline:generate',
        ]),
    'pnpm docker:up',
    'pnpm build',
    ...(installed
      ? []
      : [
          'pnpm database:generate',
        ]),
    'pnpm database:migrate && pnpm infra:local && pnpm database:seed',
    'pnpm dev',
  ].join(' && ')
}

export async function runCreateWorkspace(
  options: CreateWorkspaceOptions,
): Promise<void> {
  const view = viewOf(options.answers)
  const name = view.get('name')
  const install = view.get('install') === 'yes'
  const features = featuresOf(options.answers)
  const productApps = productAppsOf(features)
  const audiences = audiencesOf(features)
  // The apps beside those, each written as `add audience` writes it.
  const details = view.get('app_details')
  const written = new Set<string>(productApps.map((app) => app.name))
  const otherApps = writtenApps(view).filter((app) => !written.has(app))
  const folderOnlyApps = detailedApps(view).filter(isFolderOnly)
  const otherSites = otherApps.filter(
    (app) => details[app]?.platform !== 'native',
  )

  validateName(name, 'Repository name')

  await assertNoWorkspaceAbove(options.workingDirectory)

  const target = resolve(options.workingDirectory, name)

  await assertDirectoryAvailable(target)

  const { localRoot, registry } = await resolvePackageSource(
    LOCAL_ROOT_MARKER,
    options.localRoot,
  )

  const scope = workspaceScope(name)
  const baseLocale = view.get('base_locale')
  const locales = [
    baseLocale,
    ...view.get('locales').filter((locale) => locale !== baseLocale),
  ]

  // Every app answers at <app>.<project>.localhost behind portless.
  const apiBaseUrl = devUrl(API_NAME, name)
  // Shown once in the closing note; it lives in blueprint/.env.
  const blueprintPassword = randomBytes(9).toString('base64url')
  const authAppUrl = devUrl(AUTH_APP_NAME, name)
  const at = (directory: string) => resolve(target, directory)
  const turystack = (
    directory: string,
    packages: readonly string[],
  ): Record<string, string> =>
    turystackSpecs(
      at(directory),
      localRoot,
      [
        ...packages,
      ],
      registry,
    )

  const brand = {
    color: view.get('color'),
    product: view.get('product'),
  }
  const country = view.get('country')
  const market = marketOf(country)
  const translationProvider = translationProviderOf(features)
  const notificationPeers = {
    ...(features.has('smtp') ? SMTP_PEERS : {}),
    ...(features.has('notice_realtime') ? REALTIME_PEERS : {}),
    ...(translationProvider ? TRANSLATION_PEERS[translationProvider] : {}),
  }
  const redisPeers = features.has('redis') ? REDIS_PEERS : {}
  const aiLibrary = (directory: string) =>
    translationProvider
      ? turystack(directory, [
          AI_LIBRARY,
        ])
      : {}
  const apiSet = apiPackageOf(features)
  const instance = await pickInstance()
  // The contract's two edges: the entity schemas into the domain, the route
  // contracts and their assembly into the API (`PRJ-6`).
  const contract = generateContractFiles({
    audiences,
    features,
    locales,
    project: name,
    scope,
  })

  const audited = features.has('audit')
  const linkingContext = (set: PackageSet) =>
    audited ? withAuditPeer(set).turystack : set.turystack
  const domains = audited
    ? [
        'iam',
        'audit',
      ]
    : [
        'iam',
      ]
  const auditDependency = audited
    ? {
        [`${scope}/audit`]: 'workspace:*',
      }
    : {}
  const auditTree: [
    string,
    GeneratedFiles,
  ][] = audited
    ? [
        [
          'domains/audit',
          generateAuditFiles({
            dependencies: {
              [`${scope}/database`]: 'workspace:*',
              [`${scope}/iam`]: 'workspace:*',
              ...AUDIT_PACKAGE.dependencies,
              ...notificationPeers,
              ...redisPeers,
              ...aiLibrary('domains/audit'),
              ...turystack('domains/audit', AUDIT_PACKAGE.turystack),
            },
            devDependencies: {
              ...AUDIT_PACKAGE.devDependencies,
              ...turystack('domains/audit', AUDIT_PACKAGE.turystackDev),
            },
            features,
            scope,
          }),
        ],
      ]
    : []

  const tree: [
    string,
    GeneratedFiles,
  ][] = [
    [
      '.',
      generateWorkspaceFiles({
        accessSecret: randomBytes(32).toString('base64url'),
        apiName: API_NAME,
        authAppUrl,
        devDependencies: {
          ...ROOT_DEV,
          ...turystack('.', ROOT_TURYSTACK),
        },
        features,
        instance,
        origins: productApps.map((app) => ({
          name: app.name,
          url: devUrl(app.name, name),
        })),
        overrides: turystackOverrides(target, localRoot, registry),
        project: name,
        testApiKey: randomBytes(32).toString('base64url'),
      }),
    ],
    [
      'packages/brand',
      generateBrandFiles({
        brand,
        devDependencies: {
          ...BACKEND_PACKAGE_DEV,
          ...TEST_DEV,
          ...turystack('packages/brand', [
            '@turystack/backend-config',
          ]),
        },
        features,
        scope,
      }),
    ],
    [
      'packages/database',
      generateDatabaseFiles({
        baseLocale,
        country,
        databaseName: databaseName(name),
        dependencies: {
          ...DATABASE_PACKAGE.dependencies,
          ...notificationPeers,
          ...redisPeers,
          ...aiLibrary('packages/database'),
          ...turystack('packages/database', linkingContext(DATABASE_PACKAGE)),
        },
        devDependencies: {
          ...DATABASE_PACKAGE.devDependencies,
          ...turystack('packages/database', DATABASE_PACKAGE.turystackDev),
        },
        features,
        locales,
        project: name,
        scope,
      }),
    ],
    [
      'packages/theme',
      generateThemeFiles({
        brand,
        // The build reads react-ui's tokens from its stylesheet; its peers
        // are declared too, so the theme resolves the one copy web-ui does.
        devDependencies: {
          // The build reads the brand's primary colour from its data.
          [`${scope}/brand`]: 'workspace:*',
          react: WEB_UI_DEPENDENCIES.react,
          'react-dom': WEB_UI_DEPENDENCIES['react-dom'],
          ...turystack('packages/theme', THEME_TURYSTACK),
        },
        features,
        project: name,
      }),
    ],
    [
      'packages/web-ui',
      generateWebUiFiles({
        dependencies: {
          [`${scope}/brand`]: 'workspace:*',
          ...WEB_UI_DEPENDENCIES,
          ...turystack('packages/web-ui', WEB_UI_TURYSTACK),
        },
        devDependencies: {
          ...WEB_UI_PACKAGE_DEV,
          ...turystack('packages/web-ui', [
            ...WEB_TEST_TURYSTACK,
          ]),
        },
        peerDependencies: {},
        project: name,
        sources: generateWebUiSourceFiles({
          baseLocale,
          country,
          features,
          locales,
          project: name,
          scope,
        }),
      }),
    ],
    [
      'packages/mobile-ui',
      generateMobileUiFiles(name),
    ],
    [
      'packages/oauth-clients',
      generateOAuthClientsFiles({
        baseLocale,
        clients: productApps.map((app) => ({
          callbackPath: CALLBACK_PATH,
          name: app.name,
          organizationKind: app.organizationKind,
          signInLayout: app.signInLayout,
        })),
        dependencies: {},
        devDependencies: {
          ...OAUTH_CLIENTS_DEV,
          ...OAUTH_CLIENTS_PEER,
          ...turystack('packages/oauth-clients', [
            '@turystack/backend-config',
            ...WEB_TEST_TURYSTACK,
            // Each other locale of the sign-in screen's words is typed against
            // the base (`LocaleMessages`).
            ...(locales.length > 1
              ? [
                  '@turystack/i18n',
                ]
              : []),
          ]),
        },
        features,
        locales,
        scope,
      }),
    ],
    [
      'domains/iam',
      {
        ...generateIamFiles({
          dependencies: {
            [`${scope}/database`]: 'workspace:*',
            // `CompleteSignInOrchestrator` reads the organization kind each client acts for.
            [`${scope}/oauth-clients`]: 'workspace:*',
            ...IAM_PACKAGE.dependencies,
            ...notificationPeers,
            ...redisPeers,
            ...aiLibrary('domains/iam'),
            ...turystack('domains/iam', linkingContext(IAM_PACKAGE)),
          },
          devDependencies: {
            ...IAM_PACKAGE.devDependencies,
            ...turystack('domains/iam', IAM_PACKAGE.turystackDev),
          },
          features,
          locales,
          scope,
        }),
        ...contract.domain,
      },
    ],
    ...auditTree,
    [
      `apps/${API_NAME}`,
      {
        ...generateApiFiles({
          audiences,
          baseLocale,
          country,
          dependencies: {
            [`${scope}/brand`]: 'workspace:*',
            [`${scope}/database`]: 'workspace:*',
            [`${scope}/iam`]: 'workspace:*',
            [`${scope}/oauth-clients`]: 'workspace:*',
            ...auditDependency,
            ...apiSet.dependencies,
            ...notificationPeers,
            ...aiLibrary(`apps/${API_NAME}`),
            ...turystack(`apps/${API_NAME}`, apiSet.turystack),
          },
          devDependencies: {
            ...apiSet.devDependencies,
            ...turystack(`apps/${API_NAME}`, apiSet.turystackDev),
          },
          features,
          instance,
          locales,
          name: API_NAME,
          project: name,
          scope,
        }),
        ...contract.api,
      },
    ],
    [
      'packages/events',
      generateEventsFiles({
        dependencies: {
          [`${scope}/iam`]: 'workspace:*',
          ...EVENTS_PACKAGE.dependencies,
          ...notificationPeers,
          ...redisPeers,
          ...aiLibrary('packages/events'),
          ...turystack('packages/events', linkingContext(EVENTS_PACKAGE)),
        },
        devDependencies: {
          // The document's title is the brand's name.
          [`${scope}/brand`]: 'workspace:*',
          ...EVENTS_PACKAGE.devDependencies,
          ...turystack('packages/events', EVENTS_PACKAGE.turystackDev),
        },
        features,
        project: name,
        scope,
      }),
    ],
    [
      `apps/${WORKERS_APP_NAME}`,
      generateWorkersFiles({
        baseLocale,
        dependencies: {
          [`${scope}/brand`]: 'workspace:*',
          // The notification handler reads the people and keeps the inbox.
          [`${scope}/database`]: 'workspace:*',
          [`${scope}/iam`]: 'workspace:*',
          ...auditDependency,
          ...WORKERS_PACKAGE.dependencies,
          ...notificationPeers,
          ...redisPeers,
          ...aiLibrary(`apps/${WORKERS_APP_NAME}`),
          ...turystack(
            `apps/${WORKERS_APP_NAME}`,
            linkingContext(WORKERS_PACKAGE),
          ),
        },
        devDependencies: {
          ...WORKERS_PACKAGE.devDependencies,
          ...turystack(
            `apps/${WORKERS_APP_NAME}`,
            WORKERS_PACKAGE.turystackDev,
          ),
        },
        features,
        instance,
        locales,
        project: name,
        scope,
      }),
    ],
    [
      `apps/${AUTH_APP_NAME}`,
      generateWebFiles({
        apiBaseUrl,
        audience: 'auth',
        baseLocale,
        dependencies: {
          [`${scope}/brand`]: 'workspace:*',
          [`${scope}/oauth-clients`]: 'workspace:*',
          [`${scope}/theme`]: 'workspace:*',
          [`${scope}/web-ui`]: 'workspace:*',
          ...WEB_DEPENDENCIES,
          ...turystack(`apps/${AUTH_APP_NAME}`, WEB_APP_TURYSTACK),
        },
        devDependencies: {
          ...WEB_DEV,
          ...turystack(`apps/${AUTH_APP_NAME}`, [
            ...WEB_TEST_TURYSTACK,
          ]),
        },
        domains: [],
        features,
        kind: 'auth',
        locales,
        name: AUTH_APP_NAME,
        project: name,
        scope,
      }),
    ],
    ...productApps.map(
      (
        app,
      ): [
        string,
        GeneratedFiles,
      ] => [
        `apps/${app.name}`,
        generateWebFiles({
          apiBaseUrl,
          audience: app.name,
          baseLocale,
          dependencies: {
            [`${scope}/brand`]: 'workspace:*',
            [`${scope}/oauth-clients`]: 'workspace:*',
            [`${scope}/theme`]: 'workspace:*',
            [`${scope}/web-ui`]: 'workspace:*',
            ...WEB_DEPENDENCIES,
            ...turystack(
              `apps/${app.name}`,
              app.name === 'backoffice' && features.has('company')
                ? COMPANY_BACKOFFICE_TURYSTACK
                : WEB_APP_TURYSTACK,
            ),
          },
          devDependencies: {
            ...WEB_DEV,
            ...turystack(`apps/${app.name}`, [
              ...WEB_TEST_TURYSTACK,
            ]),
          },
          domains: [],
          features,
          kind: 'audience',
          locales,
          name: app.name,
          project: name,
          scope,
        }),
      ],
    ),
    [
      BLUEPRINT_DIRECTORY,
      generateBlueprintFiles({
        apiUrl: apiBaseUrl,
        blueprintPassword,
        devDependencies: turystack(BLUEPRINT_DIRECTORY, [
          '@turystack/frontend-config',
        ]),
        features,
        project: name,
        sessionSecret: randomBytes(48).toString('base64url'),
      }),
    ],
    [
      'infra',
      generateInfraFiles({
        api: API_NAME,
        blueprint: BLUEPRINT_APP_NAME,
        domain: view.get('domain'),
        features,
        hosting: view.get('hosting'),
        // From the API's folder in its image: the workspace root's script.
        migrate: 'pnpm -w run database:migrate',
        project: name,
        region: view.get('region'),
        seed: 'pnpm -w run database:seed',
        signIn: AUTH_APP_NAME,
        sites: productApps.map((app) => app.name),
        stages: view.get('stages'),
        workers: WORKERS_APP_NAME,
      }),
    ],
    [
      'pipeline',
      generatePipelineFiles({
        apps: [
          {
            kind: 'api',
            name: API_NAME,
          },
          {
            kind: 'spa',
            name: AUTH_APP_NAME,
          },
          ...productApps.map((app) => ({
            kind: 'spa' as const,
            name: app.name,
          })),
          {
            kind: 'docs',
            name: BLUEPRINT_APP_NAME,
          },
          // Its E2E invokes the deployed handler on a stage (E2E Smoke and
          // E2E Full); a pull request has no local target for a Lambda.
          {
            kind: 'workers',
            name: WORKERS_APP_NAME,
            unitTests: false,
          },
        ],
        domains: domains.map((domain) => ({
          name: domain,
        })),
        features,
        // `packages/mobile-ui` is folders only, not a project yet; the
        // events and the theme have no tests to run.
        packages: [
          {
            name: 'brand',
            unitTests: true,
          },
          {
            name: 'database',
            unitTests: true,
          },
          {
            name: 'events',
            unitTests: false,
          },
          {
            name: 'oauth-clients',
            unitTests: true,
          },
          {
            name: 'theme',
            unitTests: false,
          },
          {
            name: 'web-ui',
            unitTests: true,
          },
        ],
        project: name,
      }),
    ],
  ]

  await step(
    {
      done: 'Repository created',
      failed: 'Could not create the repository',
      start: 'Creating the repository',
    },
    async () => {
      await mkdir(target, {
        recursive: true,
      })

      for (const [directory, files] of tree) {
        await writeFiles(at(directory), pick(files, DECLARES_DEPENDENCIES))
      }
    },
  )

  if (install) {
    await step(
      {
        done: 'Dependencies installed',
        failed: 'Dependency installation failed',
        start: 'Installing dependencies with pnpm',
      },
      () => installWorkspace(target),
    )
  }

  await step(
    {
      done: 'Source written',
      failed: 'Could not write the source',
      start: 'Writing the source',
    },
    async () => {
      for (const [directory, files] of tree) {
        await writeFiles(at(directory), omit(files, DECLARES_DEPENDENCIES))
      }

      await writeFiles(target, {
        [ANSWERS_FILE]: answersFileOf(options.answers),
      })

      for (const app of folderOnlyApps) {
        await writeFiles(at(`apps/${app}`), {
          [FOLDER_KEEPER]: '',
        })
      }

      for (const app of otherApps) {
        const audience = await planAudience({
          detail: details[app] as AppDetail,
          features,
          localRoot,
          name: app,
          registry,
          root: target,
        })

        await audience.write()
      }
    },
  )

  if (install && otherSites.length > 0) {
    await step(
      {
        done: 'Apps linked',
        failed: 'Dependency installation failed',
        start: 'Linking the other apps with pnpm',
      },
      () => installWorkspace(target),
    )
  }

  await step(
    {
      done: 'Repository formatted',
      failed: 'Could not format the repository',
      start: 'Formatting with Biome',
    },
    async () => {
      // Per subtree, with the config that governs it. Formatting the whole
      // repository with one config judges React code by backend rules — which
      // is how the first run of this command reported twenty violations that
      // were really one wrong argument.
      // Resolved per subtree rather than once per kind: whether a package can
      // reach its config is a fact about that package's `node_modules`, and
      // pnpm puts a dependency where it is declared.
      for (const [kind, directories] of [
        [
          'backend',
          [
            'packages/brand',
            'packages/database',
            'packages/events',
            'packages/theme',
            ...domains.map((domain) => `domains/${domain}`),
            `apps/${API_NAME}`,
            `apps/${WORKERS_APP_NAME}`,
          ],
        ],
        [
          'frontend',
          [
            'packages/oauth-clients',
            'packages/web-ui',
            `apps/${AUTH_APP_NAME}`,
            ...productApps.map((app) => `apps/${app.name}`),
            ...otherSites.map((app) => `apps/${app}`),
            // The blueprint ships with its comments stripped on the way out,
            // and a line that lost its comment can fit where it used to wrap:
            // unformatted, `biome check` at the root fails on it.
            BLUEPRINT_DIRECTORY,
          ],
        ],
      ] as const) {
        for (const directory of directories) {
          await formatDirectory(
            at(directory),
            await resolveBiomeConfig(
              at(directory),
              target,
              localRoot,
              CLI_DIRECTORY,
              kind,
            ),
            {
              kind,
              scope,
            },
          )
        }
      }
    },
  )

  // After the source, because it runs it: the API's contract writes each
  // audience's OpenAPI and each frontend builds its `~sdk` from it, so the
  // first typecheck of a repository compiles against the contract. The same
  // command gives the blueprint the real specs, its API Reference and its
  // Events tab: a new repository never shows an example API. With
  // `--skip-install` there is nothing to run it with, and `pnpm build` does it.
  if (install) {
    await step(
      {
        done: 'SDK and blueprint references generated',
        failed: 'Could not generate the SDK',
        start:
          'Generating each frontend SDK and the blueprint API Reference and events from the contract',
      },
      () => generateSdk(target),
    )
    await step(
      {
        done: 'Pipeline generated',
        failed: 'Could not generate the pipeline',
        start: 'Rendering .github/workflows from pipeline/pipeline.ts',
      },
      () => generatePipeline(target),
    )
    await step(
      {
        done: 'Migrations generated',
        failed: 'Could not generate the migrations',
        start: 'Writing the first migration from the schema',
      },
      () => generateMigrations(target),
    )
  }

  note(
    [
      `Location   ${target}`,
      `API        apps/api · audiences ${[
        AUTH_APP_NAME,
        ...audiences,
        ...otherApps,
      ].join(' · ')}`,
      'Sign-in    apps/auth',
      `Apps       ${[
        ...productApps.map((app) => app.name),
        ...otherSites,
      ]
        .map((app) => `apps/${app}`)
        .join(' · ')}`,
      ...folderOnlyApps.map(
        (app) => `Folder     apps/${app} · only the folder, for now`,
      ),
      `Blueprint  ${devUrl(BLUEPRINT_APP_NAME, name)} · code ${blueprintPassword} (${BLUEPRINT_DIRECTORY}/.env)`,
      `Dev URLs   http://<app>.${name}.localhost:${PORTLESS_PORT} (portless, Node 24+)`,
      `${domains.length > 1 ? 'Domains   ' : 'Domain    '} ${domains.map((domain) => `domains/${domain}`).join(' · ')}`,
      'Packages   database · events · theme · web-ui · mobile-ui · oauth-clients',
      'Contract   beside each controller · apps/api/src/contract/contract.ts',
      'Infra      infra/infra.ts · turystack-infra up --stage <stage>',
      ...(features.has('smtp')
        ? [
            "E-mail     your SMTP server · put EMAIL_FROM and SMTP_URL in each stage's SSM before its first up",
          ]
        : features.has('email') && view.get('domain') === ''
          ? [
              'E-mail     NO STAGE SENDS ANY, the sign-in code included, before infra/infra.ts declares domain and email()',
            ]
          : []),
      ...(translationProvider
        ? [
            `Texts      translated by ${translationProvider} · put ${translationEnvNames(translationProvider).join(', ')} in each stage's SSM before its first up`,
          ]
        : []),
      ...(view.get('stages').includes('dev')
        ? []
        : [
            'Stages     without dev a merge deploys nothing and the Nightly runs no E2E Full',
          ]),
      'Pipeline   pipeline/pipeline.ts + infra/infra.ts → .github/workflows: Pull Request · Main · Release · Nightly · Rollback',
      'Design     pnpm design · frontends and the blueprint on the contract, no API',
      `Country    ${country} · ${market.timeZone} · ${market.currency.toUpperCase()}`,
      `Locales    ${locales.join(' · ')} (base ${baseLocale})`,
      `Source     ${
        registry ? 'Registry versions' : `Local (${localRoot ?? 'unknown'})`
      }`,
    ].join('\n'),
    'Monorepo created',
  )

  if (otherApps.some((app) => details[app]?.platform !== 'web')) {
    log.warn(audienceCopyOf(view.get('conversation_locale')).nativePending)
  }

  const agents = view.get('skills') as AgentTarget[]

  if (agents.length > 0) {
    await runSkills({
      agents,
      closing: false,
      localRoot: options.localRoot,
      // Every one: the harness names each, and a skill it names has to be there.
      skills: SKILL_IDS,
      workingDirectory: target,
    })
  }

  outro(createNextSteps(name, install))
}

export { registerOAuthClient }
