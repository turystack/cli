import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { note, outro } from '@clack/prompts'

import {
  APP_MODULE,
  MODULES_MARKER,
  ORCHESTRATION_MODULE,
  registerModule,
} from '../../../workspace/api-modules.js'
import {
  formatDirectory,
  resolveBiomeConfig,
} from '../../../workspace/format.js'
import { exists, readJson, writeFiles } from '../../../workspace/fs.js'
import { registerProject } from '../../../workspace/manifest.js'
import {
  findMissingMarkers,
  insertBefore,
  type MarkerCheck,
} from '../../../workspace/markers.js'
import { validateName, workspaceScope } from '../../../workspace/names.js'
import {
  readWorkspaceName,
  requireWorkspaceRoot,
} from '../../../workspace/root.js'
import { installWorkspace, regeneratePipeline } from '../../../workspace/run.js'
import { step } from '../../../workspace/status.js'
import {
  resolvePackageSource,
  turystackSpecs,
} from '../../../workspace/turystack.js'
import { API_NAME } from '../../create/create-workspace.js'
import {
  AI_LIBRARY,
  AUDIT_LIBRARY,
  DYNAMODB_DEPENDENCIES,
  TRANSLATION_PEERS,
  withAuditPeer,
} from '../../create/dependencies.js'
import {
  PIPELINE_DOMAINS_MARKER,
  PIPELINE_FILE,
  pipelineDomainEntry,
} from '../../create/templates/pipeline.js'
import {
  addReference,
  addToManifest,
} from '../search-index/add-search-index.js'
import {
  BARREL_FILE,
  FLOW_EXPORTS_MARKER,
  FLOW_IMPORTS_MARKER,
  FLOWS_MARKER,
  flowClass,
  flowRegistration,
  generateFlowFiles,
  generateOrchestrationFiles,
  ORCHESTRATION_DIRECTORY,
  ORCHESTRATION_NAME,
  ORCHESTRATION_PACKAGE,
  PROVIDERS_FILE,
  renderOrchestrationModule,
} from './flow-template.js'
import { resolveOperations } from './operations.js'
import type { AddFlowOptions } from './types.js'

const CLI_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../..',
)

const LOCAL_ROOT_MARKER = 'nestjs-database/package.json'

const APPS = [
  API_NAME,
  'workers',
] as const

/** What the first flow needs in the files the project owns, before any is written. */
async function checkPackageSeams(root: string): Promise<string[]> {
  const api = resolve(root, 'apps', API_NAME)
  const appModule = resolve(api, APP_MODULE)
  const problems = await findMissingMarkers([
    {
      marker: PIPELINE_DOMAINS_MARKER,
      path: resolve(root, PIPELINE_FILE),
    },
  ])
  const needed = [
    resolve(root, 'tsconfig.json'),
    ...APPS.flatMap((app) => [
      resolve(root, 'apps', app, 'package.json'),
      resolve(root, 'apps', app, 'tsconfig.build.json'),
    ]),
  ]

  for (const path of needed) {
    const found = await exists(path)

    if (!found) {
      problems.push(`${path}: file not found`)
    }
  }

  const appModuleExists = await exists(appModule)

  if (!appModuleExists) {
    problems.push(`${appModule}: file not found`)

    return problems
  }

  const edit = registerModule(
    await readFile(appModule, 'utf8'),
    ORCHESTRATION_MODULE,
    MODULES_MARKER,
  )

  if ('problem' in edit) {
    problems.push(`${appModule}: ${edit.problem}`)
  }

  return problems
}

async function createPackage(
  root: string,
  scope: string,
  domains: readonly string[],
  source: {
    localRoot?: string
    registry: boolean
  },
): Promise<void> {
  const target = resolve(root, ORCHESTRATION_DIRECTORY)
  const { dependencies: databaseDependencies = {} } = await readJson<{
    dependencies?: Record<string, string>
  }>(resolve(root, 'packages/database/package.json'))
  const onDynamodb = '@aws-sdk/lib-dynamodb' in databaseDependencies
  const audited = AUDIT_LIBRARY in databaseDependencies
  const translated = AI_LIBRARY in databaseDependencies
  const translationPeers = Object.fromEntries(
    Object.values(TRANSLATION_PEERS)
      .flatMap((peers) => Object.entries(peers))
      .filter(([name]) => name in databaseDependencies),
  )

  await writeFiles(
    target,
    generateOrchestrationFiles({
      dependencies: {
        ...ORCHESTRATION_PACKAGE.dependencies,
        ...(onDynamodb ? DYNAMODB_DEPENDENCIES : {}),
        ...translationPeers,
        ...turystackSpecs(
          target,
          source.localRoot,
          [
            ...(audited
              ? withAuditPeer(ORCHESTRATION_PACKAGE)
              : ORCHESTRATION_PACKAGE
            ).turystack,
            ...(translated
              ? [
                  AI_LIBRARY,
                ]
              : []),
          ],
          source.registry,
        ),
      },
      devDependencies: {
        ...ORCHESTRATION_PACKAGE.devDependencies,
        ...turystackSpecs(
          target,
          source.localRoot,
          [
            ...ORCHESTRATION_PACKAGE.turystackDev,
          ],
          source.registry,
        ),
      },
      domains,
      scope,
    }),
  )
  await registerProject(
    root,
    `./${ORCHESTRATION_DIRECTORY}/tsconfig.build.json`,
  )
  await insertBefore(
    resolve(root, PIPELINE_FILE),
    PIPELINE_DOMAINS_MARKER,
    pipelineDomainEntry(ORCHESTRATION_DIRECTORY.replace('domains/', '')),
    'the package',
  )

  for (const app of APPS) {
    const directory = resolve(root, 'apps', app)

    await addToManifest(resolve(directory, 'package.json'), {
      [`${scope}/${ORCHESTRATION_NAME}`]: 'workspace:*',
    })
    await addReference(
      resolve(directory, 'tsconfig.build.json'),
      `../../${ORCHESTRATION_DIRECTORY}/tsconfig.build.json`,
    )
  }

  const api = resolve(root, 'apps', API_NAME)
  const appModule = resolve(api, APP_MODULE)

  await writeFiles(api, {
    [ORCHESTRATION_MODULE.file]: renderOrchestrationModule(scope),
  })

  const edit = registerModule(
    await readFile(appModule, 'utf8'),
    ORCHESTRATION_MODULE,
    MODULES_MARKER,
  )

  if ('problem' in edit) {
    throw new Error(`${appModule}: ${edit.problem}`)
  }

  await writeFile(appModule, edit.source, 'utf8')
}

/** The called domains the API registers no module of: their operations would not resolve at boot. */
async function domainsOutsideApi(
  root: string,
  scope: string,
  domains: readonly string[],
): Promise<string[]> {
  const { dependencies = {} } = await readJson<{
    dependencies?: Record<string, string>
  }>(resolve(root, 'apps', API_NAME, 'package.json'))

  return domains.filter((domain) => !(`${scope}/${domain}` in dependencies))
}

/**
 * `turystack add flow`: an action that crosses domains, in
 * `domains/~orchestration`. The first one brings the package with it — a
 * package with no flow has no test, and Unit Tests refuses a package without
 * one — linked to the API, which registers every flow, and to the workers.
 */
export async function runAddFlow(options: AddFlowOptions): Promise<void> {
  validateName(options.context, 'Flow context')
  validateName(options.operation, 'Flow name')

  const root = await requireWorkspaceRoot(options.workingDirectory)
  const scope = workspaceScope(await readWorkspaceName(root))
  const target = resolve(root, ORCHESTRATION_DIRECTORY)
  const folder = `src/flows/${options.context}/${options.operation}`
  const packageExists = await exists(resolve(target, 'package.json'))
  const { operations, problems } = await resolveOperations(root, options.calls)
  const domains = [
    ...new Set(operations.map((operation) => operation.domain)),
  ].sort()
  const classNames = new Set(operations.map((operation) => operation.className))

  if (problems.length === 0 && domains.length < 2) {
    problems.push(
      '--calls: a flow runs operations of two domains or more — inside one domain the action is an orchestrator of it',
    )
  }

  if (classNames.size < operations.length) {
    problems.push('--calls: names the same operation twice')
  }

  if (await exists(resolve(target, folder))) {
    problems.push(`${ORCHESTRATION_DIRECTORY}/${folder}: already exists`)
  }

  if (packageExists) {
    const seams: MarkerCheck[] = [
      {
        marker: FLOW_IMPORTS_MARKER,
        path: resolve(target, PROVIDERS_FILE),
      },
      {
        marker: FLOWS_MARKER,
        path: resolve(target, PROVIDERS_FILE),
      },
      {
        marker: FLOW_EXPORTS_MARKER,
        path: resolve(target, BARREL_FILE),
      },
    ]

    problems.push(...(await findMissingMarkers(seams)))
  } else {
    problems.push(...(await checkPackageSeams(root)))
  }

  if (problems.length > 0) {
    throw new Error(
      [
        'Nothing was written: add flow needs these first.',
        ...problems.map((problem) => `  ${problem}`),
      ].join('\n'),
    )
  }

  const { localRoot, registry } = await resolvePackageSource(
    LOCAL_ROOT_MARKER,
    options.localRoot,
  )
  const name = flowClass(options.operation)

  await step(
    {
      done: `${name} created at ${ORCHESTRATION_DIRECTORY}/${folder}`,
      failed: 'Could not create the flow',
      start: `Creating ${name}`,
    },
    async () => {
      if (!packageExists) {
        await createPackage(root, scope, domains, {
          localRoot,
          registry,
        })
      }

      await writeFiles(
        target,
        generateFlowFiles({
          context: options.context,
          operation: options.operation,
          operations,
          scope,
        }),
      )

      await addToManifest(
        resolve(target, 'package.json'),
        Object.fromEntries(
          domains.map((domain) => [
            `${scope}/${domain}`,
            'workspace:*',
          ]),
        ),
      )

      for (const domain of domains) {
        await addReference(
          resolve(target, 'tsconfig.build.json'),
          `../${domain}/tsconfig.build.json`,
        )
      }

      const registration = flowRegistration(options.context, options.operation)
      const providers = resolve(target, PROVIDERS_FILE)

      await insertBefore(providers, FLOW_IMPORTS_MARKER, registration.import)
      await insertBefore(providers, FLOWS_MARKER, registration.provider)
      await insertBefore(
        resolve(target, BARREL_FILE),
        FLOW_EXPORTS_MARKER,
        registration.export,
      )
    },
  )

  if (options.install) {
    await step(
      {
        done: 'Workspace linked',
        failed: 'Dependency installation failed',
        start: 'Linking the workspace with pnpm',
      },
      () => installWorkspace(root),
    )
  }

  await step(
    {
      done: 'Flow formatted',
      failed: 'Could not format the package',
      start: 'Formatting with Biome',
    },
    async () =>
      formatDirectory(
        target,
        await resolveBiomeConfig(
          target,
          root,
          localRoot,
          CLI_DIRECTORY,
          'backend',
        ),
        {
          kind: 'backend',
          scope,
        },
      ),
  )

  const pipelineGenerated = packageExists
    ? false
    : await step(
        {
          done: 'Pipeline regenerated',
          failed: 'Could not regenerate the pipeline',
          start: 'Rendering .github/workflows from pipeline/pipeline.ts',
        },
        () => regeneratePipeline(root),
      )
  const outside = await domainsOutsideApi(root, scope, domains)

  note(
    [
      `Flow       ${name} · ${ORCHESTRATION_DIRECTORY}/${folder}`,
      `Runs       ${operations.map((operation) => `${operation.domain} · ${operation.className}`).join('\n           ')}`,
      ...(packageExists
        ? []
        : [
            `Package    ${scope}/${ORCHESTRATION_NAME}, born with its first flow`,
            `API        OrchestrationModule in apps/${API_NAME}/${APP_MODULE}`,
            'Workers    the package is linked; a handler imports the flow it runs',
            `Pipeline   ${PIPELINE_FILE} · Unit Tests${pipelineGenerated ? ' · workflows regenerated' : ' · run pnpm install && pnpm pipeline:generate to render the workflows'}`,
          ]),
      ...(outside.length > 0
        ? [
            `Missing    apps/${API_NAME} does not depend on ${outside.join(', ')} yet: register a module with its operations, or the API stops at boot`,
          ]
        : []),
    ].join('\n'),
    'Flow created',
  )

  outro(
    `Next: narrow ${name}Input to what the caller sends and pass each fact read to the operation that needs it, then the route or the handler that calls it — until one does, gate:operation-called reports the flow (UC-17).`,
  )
}
