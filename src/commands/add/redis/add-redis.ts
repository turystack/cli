import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { note, outro } from '@clack/prompts'

import {
  APP_MODULE,
  apiModuleOf,
  MODULES_MARKER,
  registerModule,
  registersModule,
} from '../../../workspace/api-modules.js'
import {
  formatDirectory,
  resolveBiomeConfig,
} from '../../../workspace/format.js'
import {
  exists,
  readJson,
  writeFiles,
  writeJson,
} from '../../../workspace/fs.js'
import { insertBefore } from '../../../workspace/markers.js'
import { workspaceScope } from '../../../workspace/names.js'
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
import { REDIS_PEERS } from '../../create/dependencies.js'
import { INFRA_FILE } from '../../create/templates/infra.js'
import {
  declarePipelineService,
  PIPELINE_FILE,
} from '../../create/templates/pipeline.js'
import { COMPOSE_SERVICES_MARKER } from '../../create/templates/workspace.js'
import { readInstance } from '../dynamodb/dynamodb-template.js'
import {
  CONSUMER_MODULES,
  composeDeclaresService,
  consumerConflict,
  localRedisUrl,
  REDIS_ENV,
  REDIS_SERVICE,
  type RedisConsumer,
  redisPort,
  renderComposeService,
  renderConsumerModule,
  resolveConsumers,
  VALKEY_IMAGE,
  VALKEY_TAG,
  withRedisEnv,
  withRedisInConfigSchema,
  withRedisInInfra,
  withRedisVolume,
} from './redis-template.js'
import type { AddRedisOptions } from './types.js'

const COMPOSE_FILE = 'docker-compose.yml'

const README_FILE = 'README.md'

const ENV_FILES = [
  '.env',
  '.env.example',
] as const

const CLI_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../..',
)

const LOCAL_ROOT_MARKER = 'nestjs-cache/package.json'

/** The pipeline's service key: it starts `valkey/valkey:<tag>` and sets `REDIS_URL`. */
const PIPELINE_SERVICE = 'redis'

/** The root README's section, added once. */
const README_SECTION = (instance: number) => `## Redis

\`turystack add redis\` runs Valkey (\`${VALKEY_IMAGE}\`), a
Redis-compatible server, as the \`${REDIS_SERVICE}\` service of
\`docker-compose.yml\`, on 127.0.0.1:${redisPort(instance)} — \`VALKEY_PORT\` moves it,
and \`${REDIS_ENV}\` with it. \`${REDIS_ENV}\` in \`.env\` points at it:
\`@turystack/nestjs-cache\`, \`nestjs-lock\`, \`nestjs-idempotency\` and
\`nestjs-rate-limit\` read it when registered with \`adapter: 'redis'\` — their
default is DynamoDB. \`turystack add redis --for
cache,lock,idempotency,rate-limit\` registers those modules so in
\`apps/${API_NAME}\`, and declares \`cache: redis()\` in \`${INFRA_FILE}\`: the
managed Redis of each stage, whose URL the deploy writes to \`${REDIS_ENV}\`.
`

type Manifest = {
  dependencies?: Record<string, string>
  [key: string]: unknown
}

function sorted(record: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(record).sort(([left], [right]) => left.localeCompare(right)),
  )
}

async function readIfExists(path: string): Promise<string | undefined> {
  const found = await exists(path)

  return found ? await readFile(path, 'utf8') : undefined
}

/** Adds what the manifest lacks and keeps what it has; answers whether it wrote. */
async function addToManifest(
  path: string,
  dependencies: Record<string, string>,
): Promise<boolean> {
  const manifest = await readJson<Manifest>(path)
  const current = manifest.dependencies ?? {}
  const missing = Object.keys(dependencies).filter((name) => !(name in current))

  if (missing.length === 0) {
    return false
  }

  await writeJson(path, {
    ...manifest,
    dependencies: sorted({
      ...dependencies,
      ...current,
    }),
  })

  return true
}

/** The root module with the module of every consumer it lacks. */
function registerConsumers(
  source: string,
  consumers: readonly RedisConsumer[],
):
  | {
      problem: string
    }
  | {
      added: RedisConsumer[]
      source: string
    } {
  const added = consumers.filter(
    (consumer) => !registersModule(source, apiModuleOf('platform', consumer)),
  )
  let next = source

  for (const consumer of added) {
    const edit = registerModule(
      next,
      apiModuleOf('platform', consumer),
      MODULES_MARKER,
    )

    if ('problem' in edit) {
      return edit
    }

    next = edit.source
  }

  return {
    added,
    source: next,
  }
}

/**
 * `turystack add redis`: Redis is not part of what `create` writes — nothing
 * generated reads it — and this puts back what a repository needs to run one
 * locally: Valkey in `docker-compose.yml` (loopback, its own volume, a health
 * check), `REDIS_URL` in `.env` and `.env.example`, and a README section.
 * `--for cache|lock|idempotency|rate-limit` also registers those modules in apps/api
 * (dependencies, `REDIS_URL` in the config schema, the app module) and
 * declares `services.redis` in `pipeline/pipeline.ts` and `cache: redis()` in
 * `infra/infra.ts`, which gives each stage its Redis. Running it twice changes
 * nothing.
 */
export async function runAddRedis(options: AddRedisOptions): Promise<void> {
  const root = await requireWorkspaceRoot(options.workingDirectory)
  const composePath = resolve(root, COMPOSE_FILE)
  const pipelinePath = resolve(root, PIPELINE_FILE)
  const infraPath = resolve(root, INFRA_FILE)
  const api = resolve(root, 'apps', API_NAME)
  const apiManifest = resolve(api, 'package.json')
  const appModule = resolve(api, APP_MODULE)
  const configSchema = resolve(api, 'src/config/config.schema.ts')
  const consumers = resolveConsumers(options.consumers)
  const wiring = consumers.length > 0

  const problems: string[] = []
  const compose = await readIfExists(composePath)
  const env = await readIfExists(resolve(root, '.env'))
  const exampleEnv = await readIfExists(resolve(root, '.env.example'))
  const composeHasService = compose ? composeDeclaresService(compose) : false

  if (compose === undefined) {
    problems.push(
      `${composePath}: not found — the services the repository runs`,
    )
  } else if (
    !(composeHasService || compose.includes(COMPOSE_SERVICES_MARKER))
  ) {
    problems.push(
      `${composePath}: ${COMPOSE_SERVICES_MARKER.trim()} — the end of \`services:\`, where Valkey is written; put the marker back or add the service by hand`,
    )
  }

  const instance = readInstance(compose ?? '', env ?? exampleEnv)

  if (instance === undefined) {
    problems.push(
      `${composePath}: no instance number — neither \`name: <project>-<5 digits>\` nor DATABASE_PORT in .env, which Valkey's port is derived from`,
    )
  }

  const pipeline = wiring ? await readIfExists(pipelinePath) : undefined
  const pipelineEdit = pipeline
    ? declarePipelineService(pipeline, PIPELINE_SERVICE, VALKEY_TAG)
    : undefined
  const infra = wiring ? await readIfExists(infraPath) : undefined
  const infraEdit = infra === undefined ? undefined : withRedisInInfra(infra)
  const moduleSource = wiring ? await readIfExists(appModule) : undefined
  const schemaSource = wiring ? await readIfExists(configSchema) : undefined

  if (wiring) {
    for (const [path, what] of [
      [
        apiManifest,
        'the API manifest the libraries are added to',
      ],
      [
        appModule,
        'the root module the Redis modules are imported in',
      ],
      [
        configSchema,
        'the config schema REDIS_URL is validated in',
      ],
      [
        pipelinePath,
        'what CI runs',
      ],
      [
        infraPath,
        'what a stage runs on',
      ],
    ] as const) {
      const found = await exists(path)

      if (!found) {
        problems.push(`${path}: not found — ${what}`)
      }
    }

    const moduleEdit =
      moduleSource === undefined
        ? undefined
        : registerConsumers(moduleSource, consumers)

    if (moduleEdit && 'problem' in moduleEdit) {
      problems.push(`${appModule}: ${moduleEdit.problem}`)
    }

    for (const consumer of consumers) {
      const path = resolve(api, apiModuleOf('platform', consumer).file)
      const conflict = consumerConflict(
        consumer,
        (await readIfExists(path)) ?? '',
      )

      if (conflict) {
        problems.push(`${path}: ${conflict}`)
      }
    }

    const schemaEdit =
      schemaSource === undefined
        ? undefined
        : withRedisInConfigSchema(schemaSource)

    if (schemaEdit && 'problem' in schemaEdit) {
      problems.push(`${configSchema}: ${schemaEdit.problem}`)
    }

    if (pipelineEdit && 'problem' in pipelineEdit) {
      problems.push(`${pipelinePath}: ${pipelineEdit.problem}`)
    }

    if (infraEdit && 'problem' in infraEdit) {
      problems.push(`${infraPath}: ${infraEdit.problem}`)
    }
  }

  if (problems.length > 0 || instance === undefined || compose === undefined) {
    throw new Error(
      [
        'Nothing was written: add redis needs these first.',
        ...problems.map((problem) => `  ${problem}`),
      ].join('\n'),
    )
  }

  const { localRoot, registry } = wiring
    ? await resolvePackageSource(LOCAL_ROOT_MARKER, options.localRoot)
    : {
        localRoot: undefined,
        registry: true,
      }

  const written: string[] = []
  const kept: string[] = []
  let registered: RedisConsumer[] = []

  await step(
    {
      done: 'Redis declared',
      failed: 'Could not add Redis',
      start: 'Declaring Valkey',
    },
    async () => {
      let composeChanged = false

      if (!composeHasService) {
        await insertBefore(
          composePath,
          COMPOSE_SERVICES_MARKER,
          renderComposeService(instance),
          'the valkey service',
        )
        composeChanged = true
      }

      const withVolume = withRedisVolume(await readFile(composePath, 'utf8'))

      if (withVolume !== undefined) {
        await writeFile(composePath, withVolume, 'utf8')
        composeChanged = true
      }

      ;(composeChanged ? written : kept).push(COMPOSE_FILE)

      for (const file of ENV_FILES) {
        const path = resolve(root, file)
        const next = withRedisEnv((await readIfExists(path)) ?? '', instance)

        if (next === undefined) {
          kept.push(file)
          continue
        }

        await writeFile(path, next, 'utf8')
        written.push(file)
      }

      const readmePath = resolve(root, README_FILE)
      const readme = await readIfExists(readmePath)

      if (readme === undefined || /^## Redis$/mu.test(readme)) {
        kept.push(README_FILE)
      } else {
        await writeFile(
          readmePath,
          `${readme.replace(/\n*$/u, '\n')}\n${README_SECTION(instance)}`,
          'utf8',
        )
        written.push(README_FILE)
      }

      if (!wiring) {
        return
      }

      const libraries = consumers.map(
        (consumer) => CONSUMER_MODULES[consumer].library,
      )
      const manifestChanged = await addToManifest(apiManifest, {
        ...REDIS_PEERS,
        ...turystackSpecs(api, localRoot, libraries, registry),
      })

      ;(manifestChanged ? written : kept).push(`apps/${API_NAME}/package.json`)

      const schema = withRedisInConfigSchema(
        await readFile(configSchema, 'utf8'),
      )

      if (schema && 'source' in schema) {
        await writeFile(configSchema, schema.source, 'utf8')
        written.push(`apps/${API_NAME}/src/config/config.schema.ts`)
      } else {
        kept.push(`apps/${API_NAME}/src/config/config.schema.ts`)
      }

      const moduleEdit = registerConsumers(
        await readFile(appModule, 'utf8'),
        consumers,
      )

      if ('problem' in moduleEdit) {
        throw new Error(`${appModule}: ${moduleEdit.problem}`)
      }

      registered = moduleEdit.added

      for (const consumer of registered) {
        const { file } = apiModuleOf('platform', consumer)

        await writeFiles(api, {
          [file]: renderConsumerModule(consumer),
        })
        written.push(`apps/${API_NAME}/${file}`)
      }

      if (registered.length > 0) {
        await writeFile(appModule, moduleEdit.source, 'utf8')
        written.push(`apps/${API_NAME}/${APP_MODULE}`)
      } else {
        kept.push(`apps/${API_NAME}/${APP_MODULE}`)
      }

      if (
        pipelineEdit &&
        'source' in pipelineEdit &&
        pipelineEdit.source !== pipeline
      ) {
        await writeFile(pipelinePath, pipelineEdit.source, 'utf8')
        written.push(PIPELINE_FILE)
      } else {
        kept.push(PIPELINE_FILE)
      }

      if (infraEdit && 'source' in infraEdit) {
        await writeFile(infraPath, infraEdit.source, 'utf8')
        written.push(INFRA_FILE)
      } else {
        kept.push(INFRA_FILE)
      }
    },
  )

  const apiTouched = written.some((file) =>
    file.startsWith(`apps/${API_NAME}/src/`),
  )

  if (apiTouched) {
    const scope = workspaceScope(await readWorkspaceName(root))

    await step(
      {
        done: 'API formatted',
        failed: 'Could not format the API',
        start: 'Formatting with Biome',
      },
      async () => {
        await formatDirectory(
          api,
          await resolveBiomeConfig(
            api,
            root,
            localRoot,
            CLI_DIRECTORY,
            'backend',
          ),
          {
            kind: 'backend',
            scope,
          },
        )
      },
    )
  }

  const manifestsChanged = written.some((file) => file.endsWith('package.json'))

  if (options.install && manifestsChanged) {
    await step(
      {
        done: 'Workspace linked',
        failed: 'Dependency installation failed',
        start: 'Linking the workspace with pnpm',
      },
      () => installWorkspace(root),
    )
  }

  const pipelineChanged = written.includes(PIPELINE_FILE)
  const infraChanged = written.includes(INFRA_FILE)
  // The deploy workflows are rendered from the infra declaration too.
  const pipelineGenerated =
    pipelineChanged || infraChanged
      ? await step(
          {
            done: 'Pipeline regenerated',
            failed: 'Could not regenerate the pipeline',
            start: 'Rendering .github/workflows from pipeline/pipeline.ts',
          },
          () => regeneratePipeline(root),
        )
      : false

  note(
    [
      `Compose    ${REDIS_SERVICE} · ${VALKEY_IMAGE} on 127.0.0.1:${redisPort(instance)} · volume valkey_data`,
      `Env        ${REDIS_ENV}=${localRedisUrl(instance)} in .env and .env.example`,
      ...(wiring
        ? [
            `API        ${consumers.map((consumer) => CONSUMER_MODULES[consumer].module).join(' · ')} in apps/${API_NAME}/src/modules/platform${
              registered.length === 0 ? ' — already registered' : ''
            }`,
            `Pipeline   ${
              pipelineChanged
                ? pipelineGenerated
                  ? `${PIPELINE_FILE} · services.${PIPELINE_SERVICE} · workflows regenerated`
                  : `${PIPELINE_FILE} · services.${PIPELINE_SERVICE} · run pnpm install && pnpm pipeline:generate to render the workflows`
                : `${PIPELINE_FILE} already declares ${PIPELINE_SERVICE}`
            }`,
            `Infra      ${INFRA_FILE} ${
              infraChanged
                ? '· cache: redis() · each stage gets it, and its cost, at the next deploy'
                : 'already declares a cache'
            }`,
          ]
        : [
            'API        nothing registered — --for cache,lock,idempotency,rate-limit registers the modules',
          ]),
      ...(written.length > 0
        ? [
            `Written    ${written.join(', ')}`,
          ]
        : []),
      ...(kept.length > 0
        ? [
            `Kept       ${kept.join(', ')} — already there`,
          ]
        : []),
    ].join('\n'),
    written.length > 0
      ? 'Redis added'
      : 'Redis was already there — nothing changed',
  )

  outro(
    wiring
      ? 'Next: pnpm docker:up — the API connects to REDIS_URL at boot.'
      : 'Next: pnpm docker:up, then register CacheModule (adapter redis, url REDIS_URL) where a library needs it — or run turystack add redis --for cache.',
  )
}
