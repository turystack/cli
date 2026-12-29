import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import process, { env as processEnvironment } from 'node:process'
import { parseEnv } from 'node:util'

import { LOCAL_CREDENTIALS, localTarget } from '@turystack/nestjs-events/local'
import { busName } from '@turystack/nestjs-events/names'
import {
  buildUnlessCurrent,
  distBuildInvocation,
} from '@turystack/nestjs-testing/e2e/vitest'

import { type Environment, repositoryRoot } from './database.js'

/**
 * The stage the E2E target provisions on the local AWS (Floci):
 * `e2e-__PROJECT__-…`, a stack of its own beside the developer's
 * `local-__PROJECT__-…` — the stage segment keeps every name apart, and
 * `nestjs-events` refuses to deploy either to AWS.
 */
export const E2E_STAGE = 'e2e'

/** The project every resource is named by (`WorkersModule.register`, `PublisherModule`). */
const PROJECT = '__PROJECT__'
const WARM_CONCURRENCY = 4
const PURGE_CONCURRENCY = 8

const workersDirectory = path.join(repositoryRoot, 'apps/workers')

/** Prints how long each step of the setup took, to stderr: where the setup's minutes go. */
export function setupStep(name: string, since: number): number {
  const now = Date.now()

  console.error(`e2e setup: ${name} in ${((now - since) / 1000).toFixed(1)}s`)

  return now
}

/** The AWS SDK clients the workers app owns (`nestjs-events local` drives the emulator with them). */
const workers = createRequire(path.join(workersDirectory, 'package.json'))

/**
 * The E2E database as the functions on the local AWS reach it: the server at
 * the address `apps/workers/docker.env` gives them — the compose network
 * (`postgres:5432`), where the functions run — with the database and the
 * credentials of the E2E database, and the connection options of that
 * address (an `sslmode` meant for another server never reaches the compose's
 * Postgres). The same server the suite reaches from this machine, under the
 * name each side knows it by.
 */
export function functionsDatabaseUrl(
  e2eDatabaseUrl: string,
  localEnvFile = path.join(workersDirectory, 'docker.env'),
): string {
  const network = parseEnv(readFileSync(localEnvFile, 'utf8')).DATABASE_URL

  assert.ok(
    network,
    `${localEnvFile} names no DATABASE_URL: the functions on the local AWS reach Postgres at the address it gives`,
  )

  const reached = new URL(network)
  const target = new URL(e2eDatabaseUrl)

  target.hostname = reached.hostname
  target.port = reached.port
  target.search = reached.search

  return target.toString()
}

/** Never handed to a command that talks to the local AWS: a real account's. */
const ACCOUNT_VARIABLES = [
  'AWS_DEFAULT_PROFILE',
  'AWS_PROFILE',
  'AWS_SESSION_TOKEN',
]

/**
 * The environment `nestjs-events local` runs in — the shell's, cut off from
 * any AWS account as `pnpm infra:local` is: the emulator's endpoint and its
 * `test` keys, no profile, no session, no config or credentials file, no
 * instance metadata. `nestjs-events local` refuses anything else on its own.
 */
function isolatedEnvironment(endpoint: string): NodeJS.ProcessEnv {
  const isolated: NodeJS.ProcessEnv = {
    ...processEnvironment,
  }

  for (const name of ACCOUNT_VARIABLES) {
    delete isolated[name]
  }

  return {
    ...isolated,
    AWS_ACCESS_KEY_ID: 'test',
    AWS_CONFIG_FILE: '/dev/null',
    AWS_EC2_METADATA_DISABLED: 'true',
    AWS_ENDPOINT_URL: endpoint,
    AWS_REGION: 'us-east-1',
    AWS_SECRET_ACCESS_KEY: 'test',
    AWS_SHARED_CREDENTIALS_FILE: '/dev/null',
  }
}

/**
 * The functions `nestjs-events local` just created or updated invoked once
 * with an empty batch, awaited: the emulator boots the container of the new
 * code now, not inside the first test that waits on a worker's effect (an
 * e-mail read with `eventually`). A function left unchanged keeps the
 * container it already had warm. What a function answers to an empty batch
 * is not read: only that it ran.
 */
async function warmFunctions(
  environment: NodeJS.ProcessEnv,
  only: ReadonlySet<string>,
): Promise<void> {
  const { InvokeCommand, LambdaClient, ListFunctionsCommand } = workers(
    '@aws-sdk/client-lambda',
  )
  // The same guard `nestjs-events local` runs: a local endpoint, the
  // emulator's keys — never the machine's credential chain.
  const target = localTarget(environment)
  const client = new LambdaClient({
    credentials: {
      ...LOCAL_CREDENTIALS,
    },
    endpoint: target.endpoint,
    // The emulator caps concurrent executions per region and answers 429
    // above it (the stage's queue pollers take slots too): a warm call
    // waits for a free slot instead of failing the setup.
    maxAttempts: 10,
    region: target.region,
  })
  const prefix = `${E2E_STAGE}-${PROJECT}-`
  const names: string[] = []
  let marker: string | undefined

  try {
    do {
      const page = await client.send(
        new ListFunctionsCommand({
          Marker: marker,
        }),
      )

      for (const found of page.Functions ?? []) {
        const name = String(found.FunctionName)
        const isTheStage = name.startsWith(prefix)
        const isDeployed = only.has(name)

        if (isTheStage && isDeployed) {
          names.push(name)
        }
      }

      marker = page.NextMarker
    } while (marker)

    // A few at a time: every function at once boots all its containers together
    // and the emulator, on a Docker VM shared with the developer's stage,
    // restarts under that peak. Idle containers are bounded by Floci's warm
    // pool (docker-compose.yml).
    for (let start = 0; start < names.length; start += WARM_CONCURRENCY) {
      await Promise.all(
        names.slice(start, start + WARM_CONCURRENCY).map((name) =>
          client.send(
            new InvokeCommand({
              FunctionName: name,
              Payload: Buffer.from(
                JSON.stringify({
                  Records: [],
                }),
              ),
            }),
          ),
        ),
      )
    }
  } finally {
    client.destroy()
  }
}

/**
 * Every queue of the stage emptied, its dead letters included: what an
 * earlier run left — events of runs already cleaned, whose rows are gone and
 * whose retries only fail — never stands in front of this run's events.
 * Before any test, never inside one: a test waits for the effect of its own
 * ids, and never touches a queue. Prints, by queue, how many messages it
 * found.
 */
async function purgeStageQueues(environment: NodeJS.ProcessEnv): Promise<void> {
  const {
    GetQueueAttributesCommand,
    ListQueuesCommand,
    PurgeQueueCommand,
    SQSClient,
  } = workers('@aws-sdk/client-sqs')
  const target = localTarget(environment)
  const client = new SQSClient({
    credentials: {
      ...LOCAL_CREDENTIALS,
    },
    endpoint: target.endpoint,
    region: target.region,
  })
  const prefix = `${E2E_STAGE}-${PROJECT}-`

  try {
    const listed = await client.send(
      new ListQueuesCommand({
        QueueNamePrefix: prefix,
      }),
    )
    const found: string[] = []

    const urls = (listed.QueueUrls ?? []) as string[]
    const purge = async (url: string) => {
      const attributes = await client.send(
        new GetQueueAttributesCommand({
          AttributeNames: [
            'ApproximateNumberOfMessages',
            'ApproximateNumberOfMessagesNotVisible',
          ],
          QueueUrl: url,
        }),
      )
      const waiting = Number(
        attributes.Attributes?.ApproximateNumberOfMessages ?? 0,
      )
      const inFlight = Number(
        attributes.Attributes?.ApproximateNumberOfMessagesNotVisible ?? 0,
      )

      if (waiting + inFlight > 0) {
        found.push(`${url.slice(url.lastIndexOf('/') + 1)}=${waiting + inFlight}`)
      }

      await client.send(
        new PurgeQueueCommand({
          QueueUrl: url,
        }),
      )
    }

    // A few queues at a time: one by one, a grown stage takes a minute.
    for (let start = 0; start < urls.length; start += PURGE_CONCURRENCY) {
      await Promise.all(urls.slice(start, start + PURGE_CONCURRENCY).map(purge))
    }

    const names = found.join(', ')
    const left = names === '' ? 'all empty' : names

    console.error(
      `e2e stage queues purged (${urls.length}): ${left}`,
    )
  } finally {
    client.destroy()
  }
}

/**
 * The functions a `nestjs-events local` table says it created or updated:
 * rows `function  <name>  created|updated  …`.
 */
export function deployedFunctions(table: string): Set<string> {
  const names = new Set<string>()

  for (const line of table.split('\n')) {
    const [type, name, action] = line.trim().split(/\s{2,}/u)
    const isDeployed = action === 'created' || action === 'updated'

    if (type === 'function' && name && isDeployed) {
      names.add(name)
    }
  }

  return names
}

/** The workspace packages the workers import: what the stage builds first. */
const WORKERS_DEPENDENCIES = '__SCOPE__/workers^...'

/**
 * What the workers' dependencies build reads and writes: each workspace
 * package `__SCOPE__/workers^...` names — its folder (sources, package,
 * tsconfig) and its `dist` — and the shared tsconfig they extend.
 */
function workersDependencies(environment: NodeJS.ProcessEnv): {
  outputs: string[]
  sources: string[]
} {
  const listed = JSON.parse(
    execFileSync(
      'pnpm',
      [
        '--filter',
        WORKERS_DEPENDENCIES,
        'ls',
        '--depth',
        '-1',
        '--json',
      ],
      {
        cwd: repositoryRoot,
        encoding: 'utf8',
        env: environment,
        maxBuffer: 16 * 1024 * 1024,
      },
    ),
  ) as {
    path: string
  }[]
  const folders = listed.map((entry) => entry.path)
  const configs = new Set<string>()

  for (const folder of folders) {
    const config = path.join(folder, 'node_modules/@turystack/backend-config')

    const isInstalled = existsSync(config)

    if (isInstalled) {
      configs.add(realpathSync(config))
    }
  }

  return {
    outputs: folders.map((folder) => path.join(folder, 'dist')),
    sources: [
      ...folders,
      ...configs,
    ],
  }
}

/**
 * The workers' stack of the `e2e` stage, created or updated on the local AWS
 * (`nestjs-events local --stage e2e`), with the functions pointed at the E2E
// turystack:if content_translation
 * database — so what a worker reads or writes (the outbox relay, the
 * translator) lands
// turystack:else
 * database — so what a worker reads or writes (the outbox relay) lands
// turystack:end
 * in the database the suite asserts on, never in the
 * development one the `local` stage reads. It reads the env files
 * `pnpm infra:local` reads, and one more over them — `DATABASE_URL`,
// turystack:if content_translation
 * `STAGE=e2e` and `TRANSLATION_PROVIDER=local` (a row a test writes is never
 * sent to a paid AI, nor a missing key a failed boot) — in a temporary file
// turystack:else
 * and `STAGE=e2e` — in a temporary file
// turystack:end
 * removed right after. Then the stage's queues are emptied of what an earlier
 * run left (`purgeStageQueues`) and the functions just created or updated are
 * warmed once. The dependencies' build is skipped when their sources and dist
 * hash as they did at the last build (`buildUnlessCurrent`). What the
 * commands print goes to stderr: a web suite's runner keeps only that of the
 * target.
 *
 * Idempotent: a second run leaves every resource unchanged and only updates
 * a function whose bundle changed. One `nestjs-events local` runs per
 * emulator at a time, so a `pnpm infra:local --watch` left running makes
 * this refuse, naming it. The stage stays on the emulator after the run —
 * its outbox relay keeps polling the E2E database every minute — so the
 * next run only updates what changed.
 *
 * Answers what the API and the seed publish to: the stage's bus.
 */
export async function provisionE2eStage(
  environment: Environment,
): Promise<Environment> {
  const endpoint = environment.AWS_ENDPOINT_URL
  const database = environment.DATABASE_URL

  assert.ok(
    endpoint,
    'AWS_ENDPOINT_URL is not set: the E2E target runs its workers on the local AWS (Floci). Set it as .env.example does, and run pnpm docker:up',
  )
  assert.ok(database, 'the E2E database is not set (E2E_DATABASE_URL)')

  const directory = mkdtempSync(path.join(os.tmpdir(), `${PROJECT}-e2e-`))
  const envFile = path.join(directory, 'e2e.env')
  const isolated = isolatedEnvironment(endpoint)
  let deployed = new Set<string>()

  writeFileSync(
    envFile,
    [
      `DATABASE_URL=${functionsDatabaseUrl(database)}`,
      `STAGE=${E2E_STAGE}`,
// turystack:if content_translation
      'TRANSLATION_PROVIDER=local',
// turystack:end
      // __WHATSAPP_DELIVERY__
      '',
    ].join('\n'),
    {
      mode: 0o600,
    },
  )

  try {
    // What the workers import, built first — each package with `tsc -p`
    // and `tsc-alias`, in dependency order, never `tsc -b` — unless the
    // stamp proves every dist current (content, not dates).
    let step = Date.now()
    const dependenciesBuild = distBuildInvocation({
      filter: WORKERS_DEPENDENCIES,
    })
    const built = buildUnlessCurrent({
      build: () =>
        execFileSync(
          dependenciesBuild.command,
          dependenciesBuild.args,
          {
            cwd: repositoryRoot,
            env: isolated,
            stdio: [
              'ignore',
              2,
              2,
            ],
          },
        ),
      ...workersDependencies(isolated),
      stampFile: path.join(
        repositoryRoot,
        'apps/api/node_modules/.cache/turystack-e2e/workers-dependencies.build.json',
      ),
    })

    console.error(
      `e2e stage: the workers' dependencies ${built === 'built' ? 'built' : 'current (build skipped: sources and dist hash as at the last build)'}`,
    )

    // The workers' own bin, run from their folder as their `infra:local`
    // runs it: `pnpm exec` would read `--env-file` as its own flag. What it
    // prints is read for the functions it created or updated.
    step = setupStep(`workers' dependencies (${built})`, step)

    const table = execFileSync(
      path.join(workersDirectory, 'node_modules/.bin/nestjs-events'),
      [
        'local',
        '--stage',
        E2E_STAGE,
        '--env-file',
        '../../.env',
        '--env-file',
        'docker.env',
        '--env-file',
        envFile,
      ],
      {
        cwd: workersDirectory,
        encoding: 'utf8',
        env: isolated,
        maxBuffer: 16 * 1024 * 1024,
        stdio: [
          'ignore',
          'pipe',
          2,
        ],
      },
    )

    process.stderr.write(table)
    deployed = deployedFunctions(table)
    setupStep('nestjs-events local', step)
  } finally {
    rmSync(directory, {
      force: true,
      recursive: true,
    })
  }

  let step = Date.now()

  await purgeStageQueues(isolated)
  step = setupStep('queues purged', step)
  await warmFunctions(isolated, deployed)
  setupStep(`${deployed.size} function(s) warmed`, step)

  return {
    EVENT_BUS_NAME: busName(E2E_STAGE, PROJECT),
  }
}

/**
 * The stage readied for one more run on a standing environment
 * (`e2e:run`): its queues emptied of what an earlier run left — events of
 * a run already cleaned, whose rows are gone and whose retries only fail
 * and hold the emulator's executions — as the local setup does before
 * every run. Nothing is built or deployed.
 */
export async function readyE2eStageForRun(
  environment: Environment,
): Promise<void> {
  const endpoint = environment.AWS_ENDPOINT_URL

  assert.ok(
    endpoint,
    'AWS_ENDPOINT_URL is not set: the standing E2E environment runs its workers on the local AWS (Floci)',
  )

  const step = Date.now()

  await purgeStageQueues(isolatedEnvironment(endpoint))
  setupStep('queues purged', step)
}
