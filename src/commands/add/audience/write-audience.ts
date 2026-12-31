import { readFile, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import {
  APP_MODULE,
  AUDIENCE_MODULES_MARKER,
  apiModuleOf,
  registerModule,
  SERVER_MODULE,
} from '../../../workspace/api-modules.js'
import { databaseEnumsFile } from '../../../workspace/database-schema.js'
import { appendEnvSections } from '../../../workspace/env.js'
import { originEnvName } from '../../../workspace/env-names.js'
import {
  assertDirectoryAvailable,
  exists,
  FOLDER_KEEPER,
  type GeneratedFiles,
  writeFiles,
} from '../../../workspace/fs.js'
import {
  DEFAULT_LOCALES,
  isSupportedLocale,
  listDomains,
  readWorkspaceLocales,
  type SupportedLocale,
} from '../../../workspace/locales.js'
import {
  containsLines,
  findMissingMarkers,
  insertBefore,
  type MarkerCheck,
} from '../../../workspace/markers.js'
import {
  titleCase,
  validateName,
  workspaceScope,
} from '../../../workspace/names.js'
import {
  REGISTRY,
  registerOAuthClient,
  registryOpening,
} from '../../../workspace/oauth-clients.js'
import { devUrl } from '../../../workspace/portless.js'
import { readWorkspaceName } from '../../../workspace/root.js'
import { turystackSpecs } from '../../../workspace/turystack.js'
import {
  WEB_APP_TURYSTACK,
  WEB_DEPENDENCIES,
  WEB_DEV,
  WEB_TEST_TURYSTACK,
} from '../../create/dependencies.js'
import type { Features } from '../../create/questions/features.js'
import type { AppDetail } from '../../create/questions/types.js'
import {
  addedAudienceModule,
  E2E_ORIGINS_MARKER,
  generateAudienceApiFiles,
  STORAGE_AVATAR_MARKER,
  storageAvatarEntry,
} from '../../create/templates/api.js'
import {
  AUDIENCE_CONTRACT_IMPORTS_MARKER,
  AUDIENCE_CONTRACT_ROUTES_MARKER,
  contractRoutesName,
  PERMISSION_KEYS_MARKER,
  renderAddedAudienceContracts,
  routeContractModule,
} from '../../create/templates/contract.js'
import {
  INFRA_FILE,
  INFRA_SITES_MARKER,
  infraSiteEntry,
} from '../../create/templates/infra.js'
import {
  CLIENT_TYPES,
  NATIVE_ANCHORS,
  registersNative,
  withNativeClients,
} from '../../create/templates/oauth-clients-native.js'
import {
  generateOpenAuthFiles,
  OPEN_EXPORTS,
  REACT_ENTRY,
} from '../../create/templates/oauth-clients-open.js'
import {
  PIPELINE_APPS_MARKER,
  PIPELINE_FILE,
  pipelineAppEntry,
} from '../../create/templates/pipeline.js'
import { CALLBACK_PATH, generateWebFiles } from '../../create/templates/web.js'
import {
  generateOpenWebUiFiles,
  OPEN_WEB_UI_EXPORTS,
  WEB_UI_ENTRY,
} from '../../create/templates/web-ui-open.js'
import {
  audienceCallers,
  audienceE2e,
  NATIVE_SCENARIOS,
  PLATFORM_AUDIENCE,
} from './api-tests.js'
import { coverAudienceOperations } from './operation-coverage.js'
import { withOpenTree } from './public-app.js'
import { rootScriptsMissing, writeAppShortcuts } from './root-shortcuts.js'

const API_DIRECTORY = 'apps/api'
const AUTH_DIRECTORY = 'apps/auth'
const EXEMPTIONS = 'e2e/scenarios.exempt.ts'
const SESSION_CLIENTS_MARKER = '  // turystack:audience-enum'
const OPEN_EXPORTS_ANCHOR = 'export { AuthProvider }'

/**
 * Where a catalogue that declares each audience's permission namespace
 * (`AUDIENCE_ACCESS`, handed to `AccessModule`'s `audiences`) takes the next
 * one. Optional: a catalogue without the declaration has nothing to fill.
 */
export const AUDIENCE_ACCESS_MARKER = '  // turystack:audience-access'

type Insertion = MarkerCheck & {
  line: string
}

export type AudienceRequest = {
  detail: AppDetail
  features: Features
  localRoot: string | undefined
  name: string
  /** The permission namespace the audience checks; by default, its people's. */
  permissions?: string
  registry: boolean
  root: string
}

export type AudiencePlan = {
  /** The web app's folder; none for an audience only an app reaches. */
  appDirectory: string | undefined
  baseLocale: SupportedLocale
  locales: SupportedLocale[]
  namespace: string
  namespaceExists: boolean
  /** The OAuth client the app signs in with, when there is one. */
  nativeClient: string | undefined
  origin: string
  scope: string
  write: () => Promise<void>
}

/** With a site too, the site takes the audience's name and the app one of its own. */
function nativeClientOf(name: string, detail: AppDetail): string | undefined {
  switch (detail.platform) {
    case 'both':
      return `${name}-app`
    case 'native':
      return name
    case 'web':
      return undefined
  }
}

/**
 * The locales the new app ships: the ones the repository's web apps already
 * ship, so every app reads in the same languages. Each one must be a locale
 * this CLI has translations for — the new app's screens are written in all of
 * them.
 */
async function audienceLocales(root: string): Promise<{
  baseLocale: SupportedLocale
  locales: SupportedLocale[]
}> {
  const found = await readWorkspaceLocales(root)
  const locales = found?.locales ?? [
    ...DEFAULT_LOCALES,
  ]
  // `readAppLocales` reads only supported folders; what the app declares
  // beyond them is in `unsupported`.
  const unknown = found?.unsupported ?? []

  if (unknown.length > 0) {
    throw new Error(
      `This repository ships ${unknown.join(', ')}, which the CLI has no translations for. Create the app with a supported locale and add the rest by hand.`,
    )
  }

  const supported = locales.filter(isSupportedLocale)
  const [baseLocale] = supported

  if (!baseLocale) {
    throw new Error('Could not find the base locale of this repository.')
  }

  return {
    baseLocale,
    locales: supported,
  }
}

/** What a native app's own tests now call leaves the suite's exemptions. */
async function updateExemptions(api: string): Promise<void> {
  const path = resolve(api, EXEMPTIONS)
  const kept = await exists(path)

  if (!kept) {
    return
  }

  const source = await readFile(path, 'utf8')

  await writeFile(
    path,
    NATIVE_SCENARIOS.reduce(
      (text, scenario) =>
        text.replace(
          new RegExp(
            ` {2}'${scenario.replace('.', '\\.')}':\\s*'[^']*',\\n`,
            'u',
          ),
          '',
        ),
      source,
    ),
    'utf8',
  )
}

/**
 * A session records the client it was signed in to: without the new one in
 * the list, the first sign-in through it fails its own schema. The list is
 * read apart from the file's others, where `customer` is also a word.
 */
async function addSessionClients(
  path: string,
  clients: readonly string[],
): Promise<void> {
  const source = await readFile(path, 'utf8')
  const end = source.indexOf(SESSION_CLIENTS_MARKER)
  const list = source.slice(source.lastIndexOf('[', end), end)
  const added = clients
    .map((client) => `  '${client}',\n`)
    .filter((line) => !list.includes(line))
    .join('')

  await writeFile(
    path,
    `${source.slice(0, end)}${added}${source.slice(end)}`,
    'utf8',
  )
}

async function readSources(
  directory: string,
  paths: readonly string[],
): Promise<Record<string, string>> {
  return Object.fromEntries(
    await Promise.all(
      paths.map(async (path) => [
        path,
        await readFile(resolve(directory, path), 'utf8'),
      ]),
    ),
  )
}

/** What `packages/web-ui` does not have yet, and a public app needs. */
async function openWebUiFiles(
  directory: string,
  scope: string,
): Promise<GeneratedFiles> {
  const entry = await readFile(resolve(directory, WEB_UI_ENTRY), 'utf8')

  return OPEN_WEB_UI_EXPORTS.every(({ line }) => entry.includes(line))
    ? {}
    : generateOpenWebUiFiles(scope, entry)
}

/** What `packages/oauth-clients` does not have yet, and this app needs. */
async function oauthClientsFiles(
  directory: string,
  name: string,
  nativeClient: string | undefined,
  isPublicSite: boolean,
): Promise<GeneratedFiles> {
  const files: GeneratedFiles = nativeClient
    ? withNativeClients(
        await readSources(directory, Object.keys(NATIVE_ANCHORS)),
        nativeClient,
      )
    : {}

  if (!isPublicSite) {
    return files
  }

  const entry = await readFile(resolve(directory, REACT_ENTRY), 'utf8')

  if (entry.includes('OpenAuthProvider')) {
    return files
  }

  return {
    ...files,
    ...generateOpenAuthFiles(name),
    [REACT_ENTRY]: `${entry.trimEnd()}\n${OPEN_EXPORTS}`,
  }
}

/**
 * One audience of the repository at `root`: its surface in the API, and the
 * app that consumes it. `create`, for each app beside the ones it always
 * writes, and `add audience` both write it from here. Every file it edits is
 * read and checked before `write` changes any.
 */
export async function planAudience(
  request: AudienceRequest,
): Promise<AudiencePlan> {
  const { detail, features, localRoot, name, registry, root } = request
  const project = await readWorkspaceName(root)
  const scope = workspaceScope(project)
  const hasSite = detail.platform !== 'native'
  const isPublicSite = hasSite && detail.access === 'public'
  const nativeClient = nativeClientOf(name, detail)
  const clients = [
    ...new Set([
      name,
      ...(nativeClient
        ? [
            nativeClient,
          ]
        : []),
    ]),
  ]
  const appDirectory = hasSite ? `apps/${name}` : undefined
  const appTarget = resolve(root, `apps/${name}`)
  const api = resolve(root, API_DIRECTORY)

  await assertDirectoryAvailable(appTarget)
  await assertDirectoryAvailable(resolve(api, 'src/controllers', name))

  const { baseLocale, locales } = await audienceLocales(root)
  const domains = await listDomains(root)
  const apiBaseUrl = devUrl('api', project)
  const origin = devUrl(name, project)

  const iam = resolve(root, 'domains/iam')
  const catalogue = resolve(
    iam,
    'src/entities/permission/permission.constants.ts',
  )
  const contract = resolve(api, 'src/contract/contract.ts')
  // The clients a session records, which the audiences a key belongs to
  // spread: one entry makes the audience both.
  const sessionClientEnum = resolve(root, databaseEnumsFile('iam'))
  const isPlatform = detail.people === 'platform'
  const namespace =
    request.permissions ?? (isPlatform ? PLATFORM_AUDIENCE : name)

  validateName(namespace, 'Permission namespace')

  if (!isPlatform && namespace === PLATFORM_AUDIENCE) {
    throw new Error(
      `Only the platform's team holds the ${PLATFORM_AUDIENCE} permissions: add --people platform, or leave --permissions out.`,
    )
  }

  if (isPlatform && namespace !== PLATFORM_AUDIENCE) {
    throw new Error(
      `An app of the platform's team checks the ${PLATFORM_AUDIENCE} permissions: leave --permissions out.`,
    )
  }

  const isIdentifier = /^[a-z_$][\w$]*$/iu.test(name)
  const key = isIdentifier ? name : `'${name}'`
  const namespaceIsIdentifier = /^[a-z_$][\w$]*$/iu.test(namespace)
  const namespaceKey = namespaceIsIdentifier ? namespace : `'${namespace}'`
  const permission = namespaceIsIdentifier
    ? `PERMISSION.${namespace}`
    : `PERMISSION['${namespace}']`
  // A namespace the catalogue already publishes — the console's, shared by a
  // staff app — gains no key: the audience checks the keys it has.
  const namespaceExists = (await exists(catalogue))
    ? containsLines(
        await readFile(catalogue, 'utf8'),
        `'${namespace}:profile.read',`,
      )
    : false
  const oauthModule = resolve(api, apiModuleOf('platform', 'oauth').file)
  const configSchema = resolve(api, 'src/config/config.schema.ts')
  const main = resolve(api, 'src/main.ts')
  // An API on Lambda keeps its audiences and its origins out of the modules
  // every function starts from.
  const serverModule = resolve(
    api,
    features.has('serverless') ? SERVER_MODULE : APP_MODULE,
  )
  const corsOrigins = features.has('serverless')
    ? resolve(api, 'src/config/cors-origins.ts')
    : main
  const e2eHarness = resolve(api, 'e2e/support/harness.ts')
  const siteInsertions: Insertion[] = [
    {
      // Its unit tests and its build, in the pipeline.
      line: pipelineAppEntry(name, 'spa'),
      marker: PIPELINE_APPS_MARKER,
      path: resolve(root, PIPELINE_FILE),
    },
    {
      // Where it runs: a site of its own in every stage.
      line: infraSiteEntry(name),
      marker: INFRA_SITES_MARKER,
      path: resolve(root, INFRA_FILE),
    },
    {
      line: `        ${key}: config.get('${originEnvName(name)}'),`,
      marker: '        // turystack:audience-origins',
      path: oauthModule,
    },
    {
      line: `  ${originEnvName(name)}: ORIGIN_SCHEMA,`,
      marker: '  // turystack:audience-origins',
      path: configSchema,
    },
    {
      // The e2e harness signs in through the new client, as its specs do.
      line: `  ${key}: '${originEnvName(name)}',`,
      marker: E2E_ORIGINS_MARKER,
      path: e2eHarness,
    },
    {
      line: `    config.get('${originEnvName(name)}'),`,
      marker: '    // turystack:audience-cors',
      path: corsOrigins,
    },
  ]
  const nativeInsertions: Insertion[] = [
    {
      // What derives an app's next refresh token from the one it presents.
      line: "      refreshTokenSecret: config.get('ACCESS_SECRET'),",
      marker: '      sessions: SessionLedger,',
      path: oauthModule,
    },
  ]
  const insertions: Insertion[] = [
    ...(hasSite ? siteInsertions : []),
    ...(nativeClient ? nativeInsertions : []),
    {
      line: `    {
      name: '${name}',
      prefix: '${name}',
      title: '${titleCase(name)} API',
    },`,
      marker: '    // turystack:audience-projects',
      path: main,
    },
    // The audience's routes, with their mocks: `gate:contract-drift` fails on
    // a controller the contract does not declare, and a Design would answer
    // the new app 404 on its own profile. Each lives in the route contract
    // beside its controller (`<resource>.controller.contract.ts`), written
    // below, and the API's `src/contract/contract.ts` registers it.
    {
      line: [
        'profile',
        'session',
      ]
        .map(
          (resource) =>
            `import { ${contractRoutesName(resource, name)} } from '${routeContractModule(name, resource)}'`,
        )
        .join('\n'),
      marker: AUDIENCE_CONTRACT_IMPORTS_MARKER,
      path: contract,
    },
    {
      line: [
        'profile',
        'session',
      ]
        .map((resource) => `    ...${contractRoutesName(resource, name)},`)
        .join('\n'),
      marker: AUDIENCE_CONTRACT_ROUTES_MARKER,
      path: contract,
    },
    {
      // The person's photo, on the audience's own profile.
      line: storageAvatarEntry(name, namespace),
      marker: STORAGE_AVATAR_MARKER,
      path: resolve(api, 'src/storage/storage.contexts.ts'),
    },
    {
      line: `  '${namespace}:profile.read',\n  '${namespace}:profile.update',`,
      marker: PERMISSION_KEYS_MARKER,
      path: catalogue,
    },
    // The surface's controller guards its profile with these keys, so the
    // catalogue publishes them, the seed writes them, and the audience is one
    // a permission may belong to. The roles that hold them follow from the
    // catalogue: every environment role holds an added audience's profile.
    {
      line: `  ${namespaceKey}: {
    profile: {
      read: '${namespace}:profile.read',
      update: '${namespace}:profile.update',
    },
  },`,
      marker: '  // turystack:audience-permissions',
      path: catalogue,
    },
    {
      line: `  {
    audience: '${namespace}',
    description: 'Read your own profile.',
    group: 'profile',
    key: ${permission}.profile.read,
    title: 'View profile',
  },
  {
    audience: '${namespace}',
    description: 'Change your own profile.',
    group: 'profile',
    key: ${permission}.profile.update,
    title: 'Edit profile',
  },`,
      marker: '  // turystack:audience-permission-seeds',
      path: catalogue,
    },
  ]

  // Every file this command edits is checked before any is written, so a
  // missing marker fails with nothing half-registered behind it.
  const oauthClients = resolve(root, 'packages/oauth-clients')
  const webUi = resolve(root, 'packages/web-ui')
  const typesPath = resolve(oauthClients, CLIENT_TYPES)
  const preparesNative =
    nativeClient !== undefined &&
    !(
      (await exists(typesPath)) &&
      registersNative(await readFile(typesPath, 'utf8'))
    )
  const nativeAnchors = Object.entries(
    preparesNative ? NATIVE_ANCHORS : {},
  ).map(([path, marker]) => ({
    marker,
    path: resolve(oauthClients, path),
  }))
  const missing = await findMissingMarkers([
    ...insertions,
    {
      marker: SESSION_CLIENTS_MARKER,
      path: sessionClientEnum,
    },
    ...nativeAnchors,
    ...(isPublicSite
      ? [
          {
            marker: OPEN_EXPORTS_ANCHOR,
            path: resolve(oauthClients, REACT_ENTRY),
          },
          ...OPEN_WEB_UI_EXPORTS.map(({ after }) => ({
            marker: after.trimEnd(),
            path: resolve(webUi, WEB_UI_ENTRY),
          })),
        ]
      : []),
  ])

  const clientRegistry = resolve(root, REGISTRY)

  const registryExists = await exists(clientRegistry)

  if (!registryExists) {
    missing.push(`${clientRegistry}: file not found`)
  } else {
    const registrySource = await readFile(clientRegistry, 'utf8')
    const clientsOpening = registryOpening(registrySource)

    if (clientsOpening === -1) {
      missing.push(`${clientRegistry}: export const CLIENTS`)
    }
  }

  const rootScripts = hasSite ? await rootScriptsMissing(root) : undefined

  if (rootScripts) {
    missing.push(rootScripts)
  }

  const audienceModule = apiModuleOf('audiences', name)
  const serverModuleExists = await exists(serverModule)
  const serverModuleEdit = serverModuleExists
    ? registerModule(
        await readFile(serverModule, 'utf8'),
        audienceModule,
        AUDIENCE_MODULES_MARKER,
      )
    : {
        problem: 'file not found',
      }

  if ('problem' in serverModuleEdit) {
    missing.push(`${serverModule}: ${serverModuleEdit.problem}`)
  }

  if (missing.length > 0) {
    throw new Error(
      [
        'Nothing was written: these files are missing what add audience edits.',
        ...missing.map((entry) => `  ${entry}`),
        'Restore the marker comments, then run it again.',
      ].join('\n'),
    )
  }

  // Rendered before the first write: a template that cannot be adapted fails
  // with nothing half-registered behind it.
  const callContext = {
    audience: name,
    detail,
    features,
    nativeClient,
  }
  const apiFiles: GeneratedFiles = {
    ...addedAudienceModule(name),
    ...generateAudienceApiFiles(
      name,
      scope,
      features,
      namespace,
      audienceCallers(callContext),
    ),
    ...audienceE2e(callContext),
    // Beside the controllers just written (CTL-12).
    ...renderAddedAudienceContracts(
      {
        audiences: [
          name,
        ],
        features,
        locales,
        project,
        scope,
      },
      name,
      namespace,
    ),
  }
  const packageFiles = await oauthClientsFiles(
    oauthClients,
    name,
    nativeClient,
    isPublicSite,
  )
  const webUiFiles = isPublicSite ? await openWebUiFiles(webUi, scope) : {}
  const webFiles = hasSite
    ? generateWebFiles({
        apiBaseUrl,
        audience: name,
        baseLocale,
        dependencies: {
          [`${scope}/brand`]: 'workspace:*',
          [`${scope}/oauth-clients`]: 'workspace:*',
          [`${scope}/theme`]: 'workspace:*',
          [`${scope}/web-ui`]: 'workspace:*',
          ...WEB_DEPENDENCIES,
          ...turystackSpecs(
            appTarget,
            localRoot,
            [
              ...WEB_APP_TURYSTACK,
            ],
            registry,
          ),
        },
        devDependencies: {
          ...WEB_DEV,
          ...turystackSpecs(
            appTarget,
            localRoot,
            [
              ...WEB_TEST_TURYSTACK,
            ],
            registry,
          ),
        },
        domains,
        features,
        kind: 'audience',
        locales,
        name,
        people: detail.people,
        project,
        scope,
      })
    : {}
  const appFiles = isPublicSite
    ? withOpenTree(webFiles, {
        audience: name,
        baseLocale,
        locales,
        people: detail.people,
        scope,
      })
    : webFiles

  async function writeSite(): Promise<void> {
    await registerOAuthClient(root, {
      callbackPath: CALLBACK_PATH,
      id: name,
      organizationKind: isPlatform ? 'platform' : 'customer',
      scopes: [],
      // An internal tool signs in on one card; a product, beside its brand.
      signInLayout: isPlatform ? 'centered' : 'split',
    })
    await writeAppShortcuts(root, name)

    const variable = `${originEnvName(name)}=${origin}`

    // The API answers this origin; the sign-in app leads back to it.
    for (const directory of [
      root,
      resolve(root, AUTH_DIRECTORY),
    ]) {
      await appendEnvSections(directory, [
        {
          env: [
            variable,
          ],
          example: [
            variable,
          ],
          title: `Client · ${titleCase(name)}`,
        },
      ])
    }

    await rm(resolve(appTarget, FOLDER_KEEPER), {
      force: true,
    })
    await writeFiles(appTarget, appFiles)
  }

  async function write(): Promise<void> {
    await writeFiles(api, apiFiles)

    if ('source' in serverModuleEdit) {
      await writeFile(serverModule, serverModuleEdit.source, 'utf8')
    }

    for (const insertion of insertions) {
      const publishedAlready = namespaceExists && insertion.path === catalogue

      if (publishedAlready) {
        continue
      }

      await insertBefore(insertion.path, insertion.marker, insertion.line)
    }

    await addSessionClients(sessionClientEnum, clients)
    await coverAudienceOperations(root, name)

    // An audience the declaration does not name cannot check a key: the
    // API would refuse to boot on the profile guard just written.
    const declaresAccess = (await readFile(catalogue, 'utf8')).includes(
      AUDIENCE_ACCESS_MARKER,
    )

    if (declaresAccess) {
      await insertBefore(
        catalogue,
        AUDIENCE_ACCESS_MARKER,
        `  ${key}: {\n    access: '${namespace}:app.access',\n    clients: [\n${clients
          .map((client) => `      '${client}',\n`)
          .join(
            '',
          )}    ],\n${isPlatform ? '    operator: true,\n' : ''}    permissions: '${namespace}',\n  },`,
      )
    }

    await writeFiles(oauthClients, packageFiles)
    await writeFiles(webUi, webUiFiles)

    if (nativeClient) {
      await updateExemptions(api)
      await registerOAuthClient(root, {
        id: nativeClient,
        organizationKind: isPlatform ? 'platform' : 'customer',
        platform: 'native',
        scopes: [],
      })
    }

    if (hasSite) {
      await writeSite()
    }
  }

  return {
    appDirectory,
    baseLocale,
    locales,
    namespace,
    namespaceExists,
    nativeClient,
    origin,
    scope,
    write,
  }
}
