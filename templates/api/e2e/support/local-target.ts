import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { env as processEnvironment } from 'node:process'

import {
  databaseOf,
  type Environment,
  e2eEnvironment,
  repositoryRoot,
} from './database.js'

const databasePackage = path.join(repositoryRoot, 'packages/database')

const owned = createRequire(path.join(databasePackage, 'package.json'))

async function ensureDatabase(url: string): Promise<void> {
  const { Client } = owned('pg')
  const maintenance = new URL(url)

  maintenance.pathname = '/postgres'

  const client = new Client({
    connectionString: maintenance.toString(),
  })
  const { database } = databaseOf(url)

  await client.connect()

  try {
    const found = await client.query(
      'select 1 from pg_database where datname = $1',
      [
        database,
      ],
    )

    if (found.rowCount === 0) {
      await client.query(`create database "${database}"`)
    }
  } finally {
    await client.end()
  }
}

async function migrate(url: string): Promise<void> {
  const { drizzle } = owned('drizzle-orm/node-postgres')
  const { migrate: apply } = owned('drizzle-orm/node-postgres/migrator')
  const database = drizzle(url, {
    casing: 'snake_case',
  })

  try {
    await apply(database, {
      migrationsFolder: path.join(databasePackage, 'drizzle'),
    })
  } finally {
    await database.$client.end()
  }
}

// turystack:if !redis
/** The DynamoDB tables the API needs to boot, on Floci, as `pnpm database:migrate` brings them. */
function syncDynamodbTables(environment: Environment): void {
  execFileSync(
    'pnpm',
    [
      'database:migrate:dynamodb',
    ],
    {
      cwd: repositoryRoot,
      env: environment,
      stdio: 'inherit',
    },
  )
}

// turystack:end
/**
 * The seed from its source, since the suite runs with the packages built and
 * this app not: from the repository root, with the e2e environment.
 * The seed boots the app, which reads DATABASE_URL from the environment
 * before the .env file — so it seeds the e2e database.
 */
export function seedInvocation(environment: Environment) {
  return {
    args: [
      '--filter',
      './apps/api',
      'exec',
      'tsx',
      'src/database/seed.ts',
    ],
    command: 'pnpm',
    environment,
  }
}

export type LocalTargetPorts = {
  port: number
}

/**
 * The e2e database created when it is missing (a reused volume never ran the
 * container's init), migrated and seeded, then this app started on it,
 * listening on the port asked for. The run's setup, next, reaches it at
 * API_URL — the same HTTP a stage answers — and every test after it speaks
 * to nothing else.
 *
 * Events take the real path, on a stage of their own: before the seed, the
 * target provisions the workers' `e2e` stage on the local AWS (Floci) at the
 * root `.env`'s `AWS_ENDPOINT_URL` (`e2e/support/e2e-stage.ts`) — apart
 * from the developer's `local` stage — with the functions reading this
 * database. The seed and the API publish to that stage's bus, its workers
 * react here, and an e-mail is read where Floci's SES holds it (the test
 * inbox, `inbox.emulator`). It needs `pnpm docker:up` first (Postgres
 * and Floci); `pnpm infra:local` is the developer's stage and not needed.
 */
export async function startLocalTarget(ports: LocalTargetPorts) {
  const environment = {
    ...e2eEnvironment(),
  }
  const url = environment.DATABASE_URL ?? ''

  const { provisionE2eStage, setupStep } = await import('./e2e-stage.js')
  let step = Date.now()

  await ensureDatabase(url)
  await migrate(url)
  // turystack:if !redis
  syncDynamodbTables(environment)
  // turystack:end
  step = setupStep('database migrated', step)

  Object.assign(environment, await provisionE2eStage(environment))
  step = setupStep('workers stage', step)

  const seed = seedInvocation(environment)

  execFileSync(seed.command, seed.args, {
    cwd: repositoryRoot,
    env: seed.environment,
    stdio: 'inherit',
  })

  Object.assign(processEnvironment, environment)
  step = setupStep('seed', step)

  const { startLocalApi } = await import('./local-api.js')
  const local = await startLocalApi(ports)

  setupStep('API listening', step)
  processEnvironment.API_URL = local.apiUrl

  return local
}

/**
 * The API alone, restarted on the environment a standing target already made
 * (`e2e:refresh --api`): the stage and the seed stay as they were; only a
 * migration the code brought is applied, and the app starts again with the
 * code as it is now.
 */
export async function restartLocalApi(
  ports: LocalTargetPorts,
  previous: Environment,
) {
  const environment: Environment = {
    ...e2eEnvironment(),
    ...previous,
  }

  await migrate(environment.DATABASE_URL ?? '')
  // turystack:if !redis
  syncDynamodbTables(environment)
  // turystack:end
  Object.assign(processEnvironment, environment)

  const { startLocalApi } = await import('./local-api.js')
  const local = await startLocalApi(ports)

  processEnvironment.API_URL = local.apiUrl

  return local
}
