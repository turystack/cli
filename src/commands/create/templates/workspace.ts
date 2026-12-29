import { renderBiomeConfig } from '../../../workspace/biome.js'
import {
  originEnvName,
  translationEnvNames,
} from '../../../workspace/env-names.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import {
  databaseName,
  titleCase,
  workspaceScope,
} from '../../../workspace/names.js'
import { REQUIRED_NODE_MAJOR } from '../../../workspace/node.js'
import { devUrl } from '../../../workspace/portless.js'
import {
  localRedisUrl,
  REDIS_ENV,
  REDIS_ENV_TITLE,
  REDIS_VOLUME,
  redisPort,
  renderComposeService,
} from '../../add/redis/redis-template.js'
import { type Features, translationProviderOf } from '../questions/features.js'
import {
  LOCAL_AWS_VOLUMES,
  localStorage,
  renderLocalAwsConfigs,
  renderLocalAwsServices,
  renderLocalEventsEnv,
  renderLocalStorageEnv,
  rootInfraLocalScript,
} from './local-aws.js'
import { signInWaysOf, socialEnvLines } from './social-providers.js'
import { renderManifest, sortedRecord } from './tsconfig.js'
import { WORKERS_APP_NAME } from './workers.js'

// turystack-proof:pattern-data — this file emits a repository as source text.

/**
 * The end of `docker-compose.yml`'s `services`: an addon's service
 * (`turystack add dynamodb`) is written above it.
 */
export const COMPOSE_SERVICES_MARKER = '  # turystack:compose-services'

/** The board of tasks, at the root and in git: born empty, each task a file of `tasks/`. */
export const BOARD_FILE = '.board/board.json'

/** The board's format, as `@turystack/proof-mode-gates` reads it. */
export const BOARD_SCHEMA = 'turystack.board/3'

/** What a web app's shortcut at the root runs inside it: `<app>:e2e` is its `test:e2e`. */
export const WEB_APP_SHORTCUTS = {
  dev: 'dev',
  e2e: 'test:e2e',
  'e2e:ui': 'test:e2e:ui',
} as const

/** What the API's shortcut at the root runs inside it. */
export const API_SHORTCUTS = {
  e2e: 'test:e2e',
} as const

/**
 * The root's shortcuts into one app, in the shape of \`api:generate\`:
 * \`pnpm console:e2e\` is \`pnpm --filter ./apps/console run test:e2e\`, run from
 * the root with no \`cd apps/*\`. \`add audience\` writes a new app's the same way.
 */
export function appShortcutScripts(
  app: string,
  shortcuts: Readonly<Record<string, string>> = WEB_APP_SHORTCUTS,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(shortcuts).map(([shortcut, script]) => [
      `${app}:${shortcut}`,
      `pnpm --filter ./apps/${app} run ${script}`,
    ]),
  )
}

/**
 * A suite of every app that has one, one app at a time: each starts its own
 * local target (API and sites) on the same ports, so two at once would fight
 * over them. An app without the script is passed over.
 */
function everyApp(script: string): string {
  return `pnpm -r --workspace-concurrency=1 --if-present run ${script}`
}

/** The packages of the server's side; every other one of `packages/` is the screens'. */
const SERVER_PACKAGES = [
  'database',
  'events',
]

function selecting(patterns: string[]): string {
  return patterns.map((pattern) => `--filter '${pattern}'`).join(' ')
}

/**
 * The root scripts `turystack-proof run --part` prefers (`<script>:<side>`), so
 * the half-written code of one side never turns the other red. The screens'
 * side is what is left once the server's is taken out: a new app or package is
 * in it with nothing to declare. Each side writes only its own tree: the
 * server's generates the OpenAPI, and the screens' their `~sdk` from it.
 */
function sideScripts(apiName: string): Record<string, string> {
  const serverApps = [
    apiName,
    WORKERS_APP_NAME,
  ].map((app) => `./apps/${app}`)
  const serverPackages = SERVER_PACKAGES.map((name) => `./packages/${name}`)
  const server = selecting([
    ...serverApps,
    './domains/*',
    ...serverPackages,
  ])
  const webApps = selecting([
    './apps/*',
    ...serverApps.map((app) => `!${app}`),
  ])
  const webPackages = selecting([
    './packages/*',
    ...serverPackages.map((name) => `!${name}`),
  ])
  const web = `${webApps} ${webPackages}`
  const buildServer = `pnpm ${selecting([
    ...serverApps.map((app) => `${app}^...`),
    './domains/*...',
  ])} run build`
  const buildWebPackages = `pnpm ${webPackages} run build`

  return {
    'check:backend': `pnpm ${server} --no-bail exec biome check .`,
    'check:frontend': `pnpm ${web} --no-bail exec biome check .`,
    'test:backend': `${buildServer} && pnpm ${server} --if-present run test`,
    // The rung `test:e2e` of the part `e2e`: the screens, with no API suite.
    'test:e2e:e2e': `pnpm ${webApps} --workspace-concurrency=1 --if-present run test:e2e`,
    'test:frontend': `${buildWebPackages} && pnpm ${web} --if-present run test`,
    'typecheck:backend': `pnpm --filter ./apps/${apiName} run openapi && pnpm --filter ./packages/events run document && ${buildServer} && pnpm ${server} run typecheck`,
    'typecheck:frontend': `${buildWebPackages} && pnpm ${webApps} --if-present run sdk:generate && pnpm ${web} run typecheck`,
  }
}

export const ROOT_PROJECTS = [
  './packages/brand/tsconfig.build.json',
  './packages/database/tsconfig.build.json',
  './packages/oauth-clients/tsconfig.build.json',
  './packages/web-ui/tsconfig.build.json',
  './domains/iam/tsconfig.build.json',
  './packages/events/tsconfig.build.json',
]

/** What the blueprint pins for its dependencies, applied at the root. */
export const BLUEPRINT_OVERRIDES = {
  'nextra-theme-docs>zod': '4.3.6',
  'nextra>zod': '4.3.6',
}

export function generateWorkspaceFiles(context: {
  accessSecret: string
  /** The sign-in app's folder under `apps/`: it gets the root's shortcuts too. */
  signInApp?: string
  /** `TEST_API_KEY` of the local stage; `.env.example` says REPLACE. */
  testApiKey?: string
  apiName: string
  authAppUrl: string
  devDependencies: Record<string, string>
  /** One per product application: where its browser is, and what the API trusts. */
  origins: {
    name: string
    url: string
  }[]
  /**
   * `pnpm.overrides`: one spec per Turystack package in local mode, so the
   * whole workspace resolves each to a single copy. Empty on the registry.
   */
  overrides?: Record<string, string>
  project: string
  /**
   * Five digits from `pickInstance`: the compose project suffix and the
   * database's host port, so two repositories never share a container, a
   * volume or a port.
   */
  instance: number
  features: Features
}): GeneratedFiles {
  const database = databaseName(context.project)
  const smtp = context.features.has('smtp')
  const lifecycleVerbs = [
    ...(context.features.has('audit')
      ? [
          'Record',
        ]
      : []),
    ...(context.features.has('company')
      ? [
          'Reinstate',
          'Suspend',
        ]
      : []),
  ]
  const redis = context.features.has('redis')
  const redisBlock = redis
    ? `
# -----------------------------------------------------------------------------
# ${REDIS_ENV_TITLE}
# -----------------------------------------------------------------------------
# The API keeps its idempotency keys in it. On a stage, infra/infra.ts creates
# the server and writes this address.
${REDIS_ENV}=${localRedisUrl(context.instance)}
`
    : ''
  const smtpBlock = smtp
    ? `
# -----------------------------------------------------------------------------
# E-mail · your SMTP server (@turystack/nestjs-notifications)
# -----------------------------------------------------------------------------
# Read by the workers on a stage and in \`pnpm workers:dev\`; on the local AWS
# (\`pnpm infra:local\`) every e-mail stays in Floci's SES. User and password
# are URL-encoded.
# EMAIL_FROM=REPLACE
# SMTP_URL=smtps://REPLACE:REPLACE@smtp.example.com:465
`
    : ''
  const liveSender = smtp
    ? `- \`EMAIL_FROM\` and \`SMTP_URL\`, the sender and your SMTP server, so the
  e-mail handler sends through it. Without the first, the handler prints each
  e-mail in this terminal.`
    : `- \`EMAIL_FROM\`, an address of an identity SES verified, so the e-mail
  handler sends through SES. In the SES sandbox it delivers only to verified
  addresses. Without it, the handler prints each e-mail in this terminal.`
  const whatsAppTemplates = [
    ...(context.features.has('phone_proof')
      ? [
          `# The one-time code template approved in WhatsApp Manager: its name, and
# the languages it was approved in, the fallback first (pt_BR,en_US,es,fr,de,it).
# WHATSAPP_OTP_TEMPLATE_NAME=REPLACE
# WHATSAPP_OTP_TEMPLATE_LANGUAGES=REPLACE
`,
        ]
      : []),
    ...(context.features.has('invite_whatsapp')
      ? [
          `# The invitation, a utility template${
            context.features.has('company')
              ? ' with the organization in its body and'
              : ' with'
          }
# a button to <the sign-in app>/invitation?token={{1}}: its name and its
# languages, the fallback first.
# WHATSAPP_INVITATION_TEMPLATE_NAME=REPLACE
# WHATSAPP_INVITATION_TEMPLATE_LANGUAGES=REPLACE
`,
        ]
      : []),
    ...(context.features.has('customer_notice_whatsapp')
      ? [
          `# The account the team opened for a customer, a utility template with no
# variable: its name and its languages, the fallback first.
# WHATSAPP_CUSTOMER_ACCOUNT_TEMPLATE_NAME=REPLACE
# WHATSAPP_CUSTOMER_ACCOUNT_TEMPLATE_LANGUAGES=REPLACE
`,
        ]
      : []),
    ...(context.features.has('notice_whatsapp')
      ? [
          `# The notice of a new sign-in, a utility template with one variable in its
# body, the device: its name and its languages, the fallback first.
# WHATSAPP_NEW_SIGN_IN_TEMPLATE_NAME=REPLACE
# WHATSAPP_NEW_SIGN_IN_TEMPLATE_LANGUAGES=REPLACE
`,
        ]
      : []),
  ].join('')
  const realtimeBlock = context.features.has('notice_realtime')
    ? `
# -----------------------------------------------------------------------------
# Realtime · AppSync Events (@turystack/nestjs-notifications)
# -----------------------------------------------------------------------------
# Written by the infra on a stage. Unset, what would reach an app stays in
# the process, which is how a developer machine runs.
# REALTIME_EVENTS_ENDPOINT=REPLACE
# REALTIME_EVENTS_NAMESPACES=user
# REALTIME_EVENTS_REGION=REPLACE
`
    : ''
  const whatsAppBlock = whatsAppTemplates
    ? `
# -----------------------------------------------------------------------------
# WhatsApp · Meta's Cloud API (@turystack/nestjs-notifications)
# -----------------------------------------------------------------------------
# local (the default) never calls Meta: each message is kept in the local
# inbox — printed by the worker under sst dev, read by the test inbox. meta
# sends it with the values below, from the Meta app's WhatsApp settings.
WHATSAPP_DELIVERY=local
# WHATSAPP_PHONE_NUMBER_ID=REPLACE
# A system user's token with whatsapp_business_messaging.
# WHATSAPP_ACCESS_TOKEN=REPLACE
${whatsAppTemplates}`
    : ''
  const translationProvider = translationProviderOf(context.features)
  const translationBlock = translationProvider
    ? `
# -----------------------------------------------------------------------------
# Translation of the texts people write (@turystack/nestjs-database)
# -----------------------------------------------------------------------------
# local calls no AI: each text comes back as "[<language>] <text>". To hear the
# real one, set ${translationProvider} with a model and its key.
TRANSLATION_PROVIDER=local
${translationEnvNames(translationProvider)
  .slice(1)
  .map((variable) => `# ${variable}=REPLACE`)
  .join('\n')}
`
    : ''
  const socialBlock = context.features.has('sign_in_social')
    ? `
# -----------------------------------------------------------------------------
# Social sign-in — the ids the providers issued you. A provider is on only
# where its id is set: unset, the API refuses its credential and the sign-in
# app hides its button. Put the same public ids in apps/auth/.env.
# -----------------------------------------------------------------------------
${socialEnvLines(context.features, {
  secrets: true,
})}
`
    : ''
  // A Postgres identifier is 63 bytes; the suffix has to fit inside them.
  const e2eDatabase = `${database.slice(0, 59)}_e2e`
  // Each test run adds `_<8 hex>` to this name, and each test file's copy
  // another.
  const testDatabase = `${database.slice(0, 42)}_test`
  const testEmailDomain = `e2e.${context.project}.test`
  const testsBlock = (testApiKey: string) => `
# -----------------------------------------------------------------------------
# Tests
# -----------------------------------------------------------------------------
# The Postgres server the database cases of the tests use: each run creates a
# database of its own on it (this name plus a suffix), migrates it, copies it
# for each test file, and drops them all.
TEST_DATABASE_URL=postgresql://${database}:${database}@localhost:${context.instance}/${testDatabase}
# Opens the test audience (/api/v1/test) to the E2E suite; unset, every route
# of it answers 401. One key per stage, never shared between two.
TEST_API_KEY=${testApiKey}
# Where the E2E suite against a stage (pnpm test:smoke, test:e2e:full in
# apps/${context.apiName} and in every web app) reaches the API when it runs here:
# this app, served by pnpm dev. A deployed stage's address comes from SSM.
API_URL=${devUrl(context.apiName, context.project)}
# Every test tenant's address lives under this domain; a stage uses
# e2e.<the product's domain>, whose mailbox the E2E suite reads.
TEST_EMAIL_DOMAIN=${testEmailDomain}
`
  const localAws = {
    instance: context.instance,
    project: context.project,
    storage: localStorage(context.project),
  }
  const origins = context.origins
    .map((origin) => `${originEnvName(origin.name)}=${origin.url}`)
    .join('\n')

  return {
    [BOARD_FILE]: `${JSON.stringify(
      {
        project: context.project,
        schema: BOARD_SCHEMA,
      },
      null,
      2,
    )}\n`,
    '.env': `# -----------------------------------------------------------------------------
# ${titleCase(context.project)} — one env file for the repository.
#
# The services below are shared, and each app validates the subset it consumes
# in its own config.schema.ts. A web app keeps its own .env instead: its values
# are per-app, and the Vite server answers them as the app's /config.json.
# -----------------------------------------------------------------------------
NODE_ENV=development
# The deploy stage, one of infra/infra.ts. A developer machine runs as dev;
# the pipeline sets the deployed ones. In prd the test audience writes only rows
# of a run's own tenants.
STAGE=dev
PORT=3000
# debug · info · warn · error
LOG_LEVEL=info
# Milliseconds a SIGTERM waits for the requests in flight before the API
# closes them; keep it below the container's stop timeout (ECS: 30 s).
# SHUTDOWN_TIMEOUT_MILLISECONDS=25000

# -----------------------------------------------------------------------------
# Database · PostgreSQL
# -----------------------------------------------------------------------------
DATABASE_URL=postgresql://${database}:${database}@localhost:${context.instance}/${database}
DATABASE_PORT=${context.instance}
# The e2e suite's own database: it migrates and seeds this one, and writes to
# it. It refuses to run without it, when its name does not end in _e2e, or
# when it is the same database as DATABASE_URL — an e2e run against the
# development database is data nobody asked to lose. The suite creates it on
# the same server when it is missing.
E2E_DATABASE_URL=postgresql://${database}:${database}@localhost:${context.instance}/${e2eDatabase}

# -----------------------------------------------------------------------------
# Sessions
# -----------------------------------------------------------------------------
ACCESS_SECRET=${context.accessSecret}
AUTH_APP_URL=${context.authAppUrl}

# Where each product application is served. The API refuses to hand a session
# to an origin it was not told about, so an app missing here cannot sign in.
${origins}

${testsBlock(context.testApiKey ?? 'REPLACE')}
${renderLocalEventsEnv(localAws)}
${renderLocalStorageEnv(localAws)}${redisBlock}${socialBlock}${translationBlock}
# -----------------------------------------------------------------------------
# Client applications · one origin per audience
# -----------------------------------------------------------------------------
# turystack add audience <name> writes one line here.
`,
    '.env.example': `# -----------------------------------------------------------------------------
# ${titleCase(context.project)} — copy to .env and fill anything marked REPLACE.
# -----------------------------------------------------------------------------
NODE_ENV=development
# The deploy stage, one of infra/infra.ts. A developer machine runs as dev;
# the pipeline sets the deployed ones. In prd the test audience writes only rows
# of a run's own tenants.
STAGE=dev
PORT=3000
# debug · info · warn · error
LOG_LEVEL=info
# Milliseconds a SIGTERM waits for the requests in flight before the API
# closes them; keep it below the container's stop timeout (ECS: 30 s).
# SHUTDOWN_TIMEOUT_MILLISECONDS=25000

# -----------------------------------------------------------------------------
# Database · PostgreSQL
# -----------------------------------------------------------------------------
DATABASE_URL=postgresql://${database}:${database}@localhost:${context.instance}/${database}
DATABASE_PORT=${context.instance}
# The e2e suite's own database: it migrates and seeds this one, and writes to
# it. It refuses to run without it, when its name does not end in _e2e, or
# when it is the same database as DATABASE_URL — an e2e run against the
# development database is data nobody asked to lose. The suite creates it on
# the same server when it is missing.
E2E_DATABASE_URL=postgresql://${database}:${database}@localhost:${context.instance}/${e2eDatabase}

# -----------------------------------------------------------------------------
# Sessions
# -----------------------------------------------------------------------------
ACCESS_SECRET=REPLACE
AUTH_APP_URL=${context.authAppUrl}

${origins}
${testsBlock('REPLACE')}
${renderLocalEventsEnv(localAws)}
${renderLocalStorageEnv(localAws)}${redisBlock}${socialBlock}${smtpBlock}${whatsAppBlock}${realtimeBlock}${translationBlock}
# -----------------------------------------------------------------------------
# Client applications · one origin per audience
# -----------------------------------------------------------------------------
`,
    '.gitignore': `coverage
dist
.env
.env.*
!.env.example
/evidence/
node_modules
*.tsbuildinfo
.sst
sst.generated.ts
`,
    // A user-level `registry=` (a company mirror, CodeArtifact) lags the public
    // registry and stopped `create` at ERR_PNPM_NO_MATCHING_VERSION. The
    // project's own .npmrc wins over the user's; scoped registries still apply.
    '.npmrc': 'registry=https://registry.npmjs.org/\n',
    '.nvmrc': `${REQUIRED_NODE_MAJOR}\n`,
    'biome.jsonc': renderBiomeConfig({
      kind: 'base',
      nested: false,
      scope: workspaceScope(context.project),
    }),
    'docker-compose.yml': `# The suffix keeps this repository's container, volume and port apart from
# any other on the machine — even another repository with the same name.
name: ${context.project}-${context.instance}

services:
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    # As on a stage's host: compiling a query costs more than running the
    # short ones an API makes.
    command: ['postgres', '-c', 'jit=off']
    ports:
      - '127.0.0.1:\${DATABASE_PORT:-${context.instance}}:5432'
    environment:
      POSTGRES_USER: ${database}
      POSTGRES_PASSWORD: ${database}
      POSTGRES_DB: ${database}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U ${database} -d ${database}']
      interval: 10s
      timeout: 5s
      retries: 5

${renderLocalAwsServices(localAws)}${redis ? `${renderComposeService(context.instance)}\n` : ''}${COMPOSE_SERVICES_MARKER}

${renderLocalAwsConfigs(localAws)}
volumes:
  postgres_data:
${[
  ...LOCAL_AWS_VOLUMES,
  ...(redis
    ? [
        REDIS_VOLUME,
      ]
    : []),
]
  .map((volume) => `  ${volume}:`)
  .join('\n')}
`,
    'package.json': renderManifest({
      devDependencies: sortedRecord(context.devDependencies),
      engines: {
        // portless, which every app's dev script runs through, needs Node 24.
        node: `>=${REQUIRED_NODE_MAJOR}`,
      },
      name: context.project,
      pnpm: {
        // blueprint/: the Nextra Layout validates its props with a schema
        // zod 4.4+ rejects, and every page answers 500. pnpm reads overrides
        // only here, at the root.
        overrides: sortedRecord({
          ...context.overrides,
          ...BLUEPRINT_OVERRIDES,
        }),
      },
      private: true,
      scripts: {
        // The API's contract writes one OpenAPI per audience, with no server,
        // and each frontend builds its `~sdk` from it. It runs first in
        // `build` and `typecheck`: a screen that disagrees with the contract
        // is a compile error, not a surprise on the real API.
        // The blueprint's AsyncAPI document comes from packages/events, the
        // same way each frontend's SDK comes from the API's contract. Last,
        // the blueprint takes the API's specs and rewrites its API Reference
        // and Events tab from them and from the AsyncAPI: what it shows is
        // what the code generated, never a copy made by hand.
        'api:generate': `pnpm --filter ./apps/${context.apiName} run openapi && pnpm -r --if-present run sdk:generate && pnpm --filter ./packages/events run document && pnpm --filter ./blueprint run docs:sync --from ../apps/${context.apiName}/openapi`,
        // One app's script from the root, as `api:generate` is: `pnpm console:e2e`.
        ...appShortcutScripts(context.apiName, API_SHORTCUTS),
        ...Object.assign(
          {},
          ...[
            context.signInApp ?? 'auth',
            ...context.origins.map((origin) => origin.name),
          ].map((app) => appShortcutScripts(app)),
        ),
        // `tsc -b` walks the references in tsconfig.json, so it compiles every
        // package in dependency order and refuses a cycle between two domains.
        // The recursive pass afterwards is for what tsc does not build: the Vite
        // apps, and the alias rewrite the API needs after its own compile.
        build: 'pnpm api:generate && tsc -b && pnpm -r --if-present run build',
        check: 'biome check .',
        'check:fix': 'biome check --write .',
        'database:generate':
          'pnpm --filter ./packages/database database:generate',
        'database:migrate': `pnpm database:migrate:postgres${redis ? '' : ' && pnpm database:migrate:dynamodb'}`,
        ...(redis
          ? {}
          : {
              'database:migrate:dynamodb':
                'pnpm --filter ./packages/database database:migrate:dynamodb',
            }),
        'database:migrate:postgres':
          'pnpm --filter ./packages/database database:migrate:postgres',
        // The catalogue in the source, written into the database. Runs after
        // the migration and before the first sign-up, which needs `OWNER`.
        'database:seed': 'pnpm --filter ./apps/api database:seed',
        'database:studio': 'pnpm --filter ./packages/database database:studio',
        // The contract's mock answers at the API's name, so one of the two
        // runs at a time: `dev` the real API, `design` the mock — the API's
        // own `design` script, beside every other app's `dev`.
        design: `pnpm --filter ./apps/${context.apiName} run design & pnpm -r --parallel --if-present --filter '!./apps/${context.apiName}' run dev`,
        dev: 'pnpm -r --parallel --if-present run dev',
        'docker:down': 'docker compose down',
        // `--wait`: back only when every service answers its health check,
        // so the tests' database cases never race Postgres's own start.
        'docker:up': 'docker compose up -d --wait',
        format: 'biome format --write .',
        gate: 'turystack-proof run',
        'gate:report': 'turystack-proof report --out .',
        // `infra/infra.ts`: typechecked against `@turystack/infra`, then held
        // to the app folders it deploys. Every stage command takes --stage.
        'infra:check': 'tsc -p infra && turystack-infra check',
        // What a stage deploys for apps/workers, created on docker compose's
        // Floci instead (`pnpm docker:up` first) — never on AWS.
        'infra:local': rootInfraLocalScript(context.project, WORKERS_APP_NAME),
        'infra:preview': 'turystack-infra preview',
        'infra:up': 'turystack-infra up',
        lint: 'biome lint .',
        // `.github/workflows` is rendered from `pipeline/pipeline.ts`; the
        // check fails on a hand edit or a project the declaration misses.
        'pipeline:check': 'turystack-pipeline check',
        'pipeline:generate': 'turystack-pipeline generate',
        // `tsc -b` first, in all three: a workspace package resolves through
        // its `dist`, and `tsc --noEmit` inside one package does not build the
        // packages it depends on. Without the build step a fresh clone fails
        // on the codes the domain publishes rather than on anything it wrote.
        // `pnpm build`, not `tsc -b`: an app imports a domain by its package
        // entry point, and `tsc -b` emits the JavaScript without rewriting the
        // `@/` specifiers inside it. A test that reaches a domain then fails on
        // a module it cannot resolve.
        // A domain's database cases need Postgres: `pnpm docker:up` first.
        test: 'pnpm build && pnpm -r --if-present run test',
        'test:coverage': 'pnpm build && pnpm -r --if-present run test:coverage',
        // Every app's E2E, one app at a time — each starts its own local target.
        'test:e2e': everyApp('test:e2e'),
        'test:e2e:full': everyApp('test:e2e:full'),
        'test:e2e:smoke': everyApp('test:e2e:smoke'),
        'test:smoke': everyApp('test:smoke'),
        // `alias` right after `tsc -b`, which re-emits what changed with its
        // `@/` imports as written: without it, a typecheck leaves a `dist` the
        // API cannot import until the next build.
        typecheck:
          'pnpm api:generate && tsc -b && pnpm -r --if-present run alias && pnpm -r --if-present run typecheck',
        // The workers on your own stage through `sst dev`: `pnpm workers:dev
        // --stage joao`, the flags handed down to `nestjs-events dev`.
        'workers:dev': `pnpm --filter ./apps/${WORKERS_APP_NAME} run workers:dev`,
        ...sideScripts(context.apiName),
      },
      // Each package of domains/ has a 3-letter code — its rule id prefix,
      // lowercased — that names its workers handlers' AWS resources:
      // <stage>-<project>-<dom>-<handler>-<type> (gate:domain-codes).
      // The blueprint is at the root: the gates, the infra and the pipeline
      // read its folder here.
      turystack: {
        blueprint: 'blueprint',
        domainCodes: {
          ...(context.features.has('audit') && {
            audit: 'adt',
          }),
          iam: 'iam',
        },
        ...(lifecycleVerbs.length > 0 && {
          lifecycleVerbs,
        }),
      },
      type: 'module',
      version: '0.0.0',
    }),
    'pnpm-workspace.yaml': `packages:
  - apps/*
  - blueprint
  - domains/*
  - packages/*
`,
    'README.md': `# ${context.project}

Turystack monorepo, generated by \`@turystack/cli\`. It authenticates from the
first run.

## Shape

\`\`\`text
apps/         delivery: the API, the sign-in app, one app per audience, the workers
blueprint/    what the product does: docs, board and design
domains/      one package per business domain — it exports the use cases
packages/     shared: the database, what the apps reuse
pipeline/     pipeline.ts — what CI runs; .github/workflows is generated from it
infra/        infra.ts — where each app runs on AWS, per stage
.board/       the tasks: board.json and one tasks/T-<n>.json each, written by the harness
\`\`\`

Every domain is its own package, and no domain runs another's operations. An
action that needs two of them is a flow of \`domains/~orchestration\`, the one
package that depends on them all. It is born with the first flow:
\`turystack add flow <context>/<operation> --calls <domain>/<operation>,<domain>/<operation>\`.

The contract — what the API promises — lives at its two edges. Each domain
holds its entity schemas, one per aggregate. Each controller of
\`apps/${context.apiName}\` has its route contract beside it,
\`<resource>.controller.contract.ts\`: its routes, the requests and responses
picked from those entities, a mock for each route and the codes it answers
from the domain's catalogue. \`apps/${context.apiName}/src/contract/contract.ts\`
assembles them, and \`src/contract/openapi.ts\` writes
\`apps/${context.apiName}/openapi/<audience>.json\`.
A frontend imports neither: it compiles against \`src/~sdk\`, which
\`@turystack/react-query-sdk\` generates from that document, with no server
running. \`pnpm api:generate\`
regenerates it, and \`pnpm build\` and \`pnpm typecheck\` run that first.
\`~sdk\` is committed and never edited by hand. The same command copies the
documents into \`blueprint/public/openapi\` and rewrites the blueprint's
API Reference and Events tab from them and from \`packages/events\`
(\`gate:docs-reference-in-sync\` fails a copy that drifted).

## Pipeline

\`.github/workflows/pull-request.yml\` is generated from
\`pipeline/pipeline.ts\`, which names every app, domain and package. To change
what CI runs, change the declaration and run \`pnpm pipeline:generate\`;
\`pnpm pipeline:check\` fails on a hand-edited or hand-written workflow, a
project the declaration misses, and a domain without the \`test:coverage\`
script its job runs. A pull request runs, for the projects it
touches: Setup · Affected Projects · Package Build · Static Checks · Pattern
Gates · Unit Tests · E2E Tests · App Build ·
Infra Preview · Pull Request Result — the one required check, red when any
job before it failed.

A domain's tests — unit and database cases in the same files — run on the
services \`pipeline/pipeline.ts\` declares,
the ones \`docker-compose.yml\` runs locally: Postgres alone — the sign-ins
in progress are rows of it too (\`oauth_store_record\`). DynamoDB is not one of them by default: \`turystack add dynamodb\` adds it to
both, with
\`DYNAMODB_ENDPOINT\` in \`.env\` and the AWS SDK clients the
\`@turystack/nestjs-database\` DynamoDB adapter needs.

\`infra/infra.ts\` says where each app runs on AWS — the API ${
      context.features.has('serverless')
        ? 'as Lambda\nfunctions behind API Gateway, its Postgres on one server'
        : 'behind\nAPI Gateway with its Postgres'
    }, each SPA on CloudFront, the blueprint on Amplify — and
the deploy workflows are rendered from it too, for the \`stages\` it declares:
**Main** (a push to \`main\`: the checks, every app built once and kept by
commit, then the deploy to \`dev\` and E2E Smoke when \`dev\` is a stage),
**Release** (by hand, with a version: the same artifacts to each other stage
in turn, then \`prd\`), **Nightly** (every project, and a
Discord notice on failure) and **Rollback** (by hand, per stage: the previous
artifacts). The blueprint is the exception: Amplify builds it per stage, from
the very commit each workflow names. \`pnpm pipeline:check\` fails when an app the pipeline deploys
has no entry there. Every \`turystack-infra\` command that acts on a stage
takes \`--stage\`, one of those; there is no default.

## Notices on Discord

Each channel has a webhook, kept as a secret of the GitHub repository. One
that is missing only turns its channel off.

| Channel | Secret | What it gets |
|---|---|---|
| \`#production\` | \`DISCORD_WEBHOOK_PRODUCTION\` | a failed smoke, version or rollback |
| \`#deploys\` | \`DISCORD_WEBHOOK_DEPLOYS\` | \`main\` ready for production, a version published or rolled back |
| \`#pipeline\` | \`DISCORD_WEBHOOK_PIPELINE\` | a failed pull request, \`main\` broken or back, the night |
| \`#alerts\` | \`DISCORD_WEBHOOK_ALERTS\` | the alarms of each stage |
| \`#budget\` | \`DISCORD_WEBHOOK_BUDGET\` | what the AWS account spends |

\`#budget\` needs the month's limit in \`infra/infra.ts\`:
\`budget: budget({ monthlyLimitUsd: 80 })\`, from \`@turystack/infra\`.

## First run

\`\`\`bash
pnpm install
pnpm docker:up
pnpm build
pnpm database:generate && pnpm database:migrate && pnpm infra:local && pnpm database:seed
pnpm dev
\`\`\`

\`pnpm build\` comes before the database steps because the API imports each
domain by its package entry point, which is \`dist\`: on a repository nobody has
built yet, the seed and \`pnpm dev\` both stop at the first import. The seed is
what puts the roles and the permissions in the database — without it the first
person to sign in gets a session that is allowed to do nothing.
\`pnpm infra:local\` comes before the seed because the seed publishes to the
local event bus, and refuses to start while there is none.

\`pnpm dev\` starts every app behind portless (Node 24+), each at its own
name instead of a port: \`http://api.${context.project}.localhost:1356\`,
\`http://auth.${context.project}.localhost:1356\`, \`http://console.${context.project}.localhost:1356\` and so on.
The blueprint — Docs, Board and Design — answers at
\`http://blueprint.${context.project}.localhost:1356\`; the access code is in
\`blueprint/.env\`. \`pnpm run dev:app\` inside an app runs it without
the proxy, on the port its framework picks.
Add a product application with \`turystack add audience <name>\`, and it comes
up already redirecting to sign-in.

## Design

\`\`\`bash
pnpm design
\`\`\`

\`pnpm design\` starts every frontend and the blueprint on the API's contract
(\`apps/${context.apiName}/src/contract/design.ts\`) instead of the API: same paths, same
OpenAPI, answers from the mocks. It needs no database and boots no Nest; it
builds the domains first, which the route contracts pick their schemas from.
The mock takes the API's name
(\`http://api.${context.project}.localhost:1356\`), so no frontend changes a variable
between the two, and \`pnpm dev\` and \`pnpm design\` run one at a time.

What holds the two together is checked, not tested. \`pnpm gate\` runs the
contract — every mock against its schema, every operation called by an E2E
test tagged \`@<operationId>:default\` in its title, every business code a route
answers asserted by a test of its domain — and the API's E2E suite refuses to start against an API whose published OpenAPI is not the
contract, route by route.

## How a person signs in

\`\`\`text
apps/<audience>  →  GET /api/v1/auth/authorize?client_id=…&code_challenge=…
apps/auth        →  ${signInWaysOf(context.features)}
API              →  302 back, ?code=…
apps/<audience>  →  POST /api/v1/auth/token  →  Set-Cookie (httpOnly)
                    the page only learns { expires_at }
\`\`\`

No token ever reaches JavaScript. The \`expires_at\` hint is what lets a reload
decide, synchronously, whether to render the protected route — so a protected
screen never flashes a login form.

Which applications may sign a person in is \`packages/oauth-clients\`, read by
the browser **and** by the API. One list, so a redirect target cannot be
registered on one side and missing on the other.

## Scripts

| Command | Purpose |
| --- | --- |
| \`pnpm api:generate\` | Regenerate each frontend's \`src/~sdk\`, the events document, and the blueprint's API Reference and Events tab from the contract |
| \`pnpm build\` | Regenerate the SDK and compile every package in dependency order |
| \`pnpm dev\` | Run every app against the real API |
| \`pnpm design\` | Run the frontends and the blueprint on the contract's mock, with no API |
| \`pnpm typecheck\` | Type-check every package, tests included |
| \`pnpm test\` | Every package's tests: unit cases, and a domain's database cases on a copy of the run's database (\`pnpm docker:up\` first) |
| \`pnpm check\` | Run the Biome quality gate |
| \`pnpm check:backend\` · \`typecheck:backend\` · \`test:backend\` | The same on the server's side alone: the API, the workers, the domains, the database and the events. \`:frontend\` is every other app and package. \`turystack-proof run --task T-<n> --part <part>\` runs them |
| \`pnpm gate\` | Run the Turystack proof gates |
| \`pnpm pipeline:generate\` | Render \`.github/workflows\` from \`pipeline/pipeline.ts\` |
| \`pnpm pipeline:check\` | Fail when a workflow differs from the declaration or a project has no pipeline |
| \`pnpm infra:check\` | Typecheck \`infra/infra.ts\` and fail when it deploys an app folder that does not exist |
| \`pnpm infra:preview --stage <stage>\` | What \`turystack-infra up\` would change in a stage |
| \`pnpm infra:up --stage <stage>\` | Deploy a stage's infrastructure |
| \`pnpm database:migrate\` | Apply pending migrations${redis ? '' : ' and bring the DynamoDB tables to `packages/database/dynamodb.config.ts` (`database:migrate:postgres` and `database:migrate:dynamodb` run one of the two)'} |
| \`pnpm api:e2e\` | Create, migrate and seed \`E2E_DATABASE_URL\`, then run the API's e2e suite against it |
| \`pnpm test:e2e\` | Every app's E2E on its local target, one app at a time (\`test:e2e:smoke\`: the critical cases alone; \`test:smoke\` and \`test:e2e:full\` against a stage) |
| \`pnpm <app>:e2e\` | One web app's E2E on the local target — \`console:e2e\`, \`auth:e2e\`, \`backoffice:e2e\` |
| \`pnpm <app>:e2e:ui\` | The same in Playwright's UI: every scenario of every file, each run with its timeline |
| \`pnpm <app>:dev\` | One app's dev server, behind the proxy, from the root |
| \`pnpm workers:dev --stage <yours>\` | The workers on your own AWS stage through \`sst dev\` — see [E-mail and events on a developer machine](#e-mail-and-events-on-a-developer-machine) |

The E2E suite reaches the test audience (\`/api/v1/test\`) with
\`TEST_API_KEY\`: a run is opened, each file gets its own tenant
(\`useTenant()\`, an organization marked \`is_test\`), and the run's cleanup
removes, for good, everything it created — in the database and in every
provider. \`POST /api/v1/test/sweeps\` (the Test Sweeper) cleans the runs older
than 24 hours that died without their cleanup.

Every web app has the same two suites in a browser (Playwright,
\`playwright.config.ts\` and \`e2e/\`): \`test:smoke\` signs a tenant's owner in
through \`apps/auth\` and opens the app's critical screens, \`test:e2e:full\`
its account screens too. It opens each site at its \`<APP>_ORIGIN\`
(\`AUTH_APP_URL\` for the sign-in app) and seeds through \`API_URL\`; locally
it drives the installed Google Chrome, and the report — JUnit, HTML, the
flaky cases, a failure's trace — lands in the app's \`e2e-results/\`.

## E-mail and events on a developer machine

A running app always publishes to a bus — there is no in-memory transport.
On a developer machine that bus is Floci's, the local AWS:

\`\`\`bash
pnpm docker:up       # Postgres, Floci${redis ? ', Valkey' : ''}
pnpm infra:local     # the bus, the queues and apps/workers' functions on Floci
pnpm dev
\`\`\`

\`EVENT_BUS_NAME\` and \`AWS_ENDPOINT_URL\` in the root \`.env\` point the API, the
seed and the e2e local target at it; without them, or with Floci down, they
refuse to boot and name the two commands. An e-mail goes the stage's way —
the API publishes, the e-mail function on Floci renders it and sends it
through Floci's SES — and is read at \`<AWS_ENDPOINT_URL>/_aws/ses\` or in the
Floci console; the e2e suite's test inbox reads it there too.

\`pnpm workers:dev --stage <yours>\` runs \`apps/workers\` on your own stage
through \`sst dev\`: SST deploys the bus and the queues, and every handler runs
on this machine. It refuses \`dev\`, \`stg\`, \`prd\` and any other stage of
\`infra/infra.ts\`. It reads
\`AWS_PROFILE\` and \`AWS_REGION\` (or \`--profile\` and \`--region\`). Add to
the root \`.env\`, which the API and the handlers both read:

- \`EVENT_BUS_NAME=<yours>-${context.project}-bus\`, the stage's bus, so the API
  publishes there;
${liveSender}

\`pnpm infra:local\` creates on Floci what a stage deploys for
\`apps/workers\` — the bus, the queues, the functions — under the stage
\`local\`. It refuses any endpoint that is not this machine and any keys but
Floci's \`test\`/\`test\`, and prints every key a function gets with its
value masked.

## Photos and other files

The browser sends a file straight to a bucket, with an upload the API signs
for one file, one size and one person; the profile then takes its key
(\`apps/${context.apiName}/src/storage/storage.contexts.ts\` says which files, and who may send
them). On this machine the bucket is Floci's: \`pnpm docker:up\` creates it,
opens the photos' folder to be read and lets the sites post to it.

On a stage, \`@turystack/infra\` does not create this bucket yet. Until it
does, an administrator makes it once per stage, before the first
\`pnpm infra:up\`, which stops while either key below is missing:

1. A private S3 bucket, encrypted, with every public access blocked, named
   \`<stage>-${context.project}-storage\`: the API's role reaches no bucket of another
   prefix.
2. A CloudFront distribution over it, with an origin access control, and a
   bucket policy that lets it read only \`users/*/user-avatar/*\` — the rest
   of the bucket is private, the uploads not saved yet included.
3. CORS on the bucket: \`POST\` from the origin of each site of the stage. A new
   site adds its own.
4. A lifecycle rule that expires \`temp/\` after one day: an upload nobody
   saved.
5. In SSM, \`/<stage>/${context.project}/BUCKET_NAME\` is the bucket's name and
   \`/<stage>/${context.project}/CDN_BASE_URL\` the distribution's address, with
   \`https://\` and no slash at the end. Photos are kept by their full address:
   changing it later is a migration of \`iam_user.avatar_url\`.

A photo replaced or removed is deleted from the bucket; the photo of an
account that was deleted stays, as the rest of its data does.

## Idempotency

A creation repeated with the same \`Idempotency-Key\` answers the first
result, on every route that answers 201 (\`apps/${context.apiName}/src/idempotency\`).
${
  redis
    ? `The keys live in Redis (\`${REDIS_ENV}\`): Valkey, on 127.0.0.1:${redisPort(context.instance)}, on this
machine (\`VALKEY_PORT\` moves it, and \`${REDIS_ENV}\` with it), and the
ElastiCache of \`infra/infra.ts\` on a stage.`
    : `The keys live in DynamoDB, in \`<stage>-${context.project}-idempotent-requests\`:
\`pnpm database:migrate\` creates it from \`packages/database/dynamodb.config.ts\`,
here on Floci and on a stage before the API's deploy.`
}

## Before the first task

\`pnpm gate\` stops at Structure on a repository nobody has bootstrapped yet,
and that is the gate working. Three checks stay red until the harness runs:

| Check | Why it is red | What turns it green |
| --- | --- | --- |
| \`bootstrap-complete\` | the pages about the product still carry their unfilled marker, and there is no board | the docs bootstrap (\`turystack-harness\` › \`02-docs.md\`) |
| \`docs-unfilled\` | same pages, read by the docs' own law (\`DOC-8\`) | the same bootstrap |
| \`board-covers-spec\` | \`.board/\` has no task yet, so none covers an id | the board derived from the docs (\`04-board.md\`) |

The docs ship with the pages of what the project is born doing already written:
${
  context.features.has('audit')
    ? '`IAM` and `Audit`, their rules and their tables'
    : '`IAM`, its rules and its tables'
}. They carry no
marker, and change with the code they describe. The bootstrap writes the rest:
what the product is, its decisions and its own domains. No task starts before
the three are green (\`HRN-1\`).

## Brand

\`packages/brand\` is who the product is — born from the
name and the colour given to \`turystack create\`: its name and colours
(\`src/brand.json\`), its mark and its wordmark (\`public/\`). Every web app serves
\`public/\` as its root, so the favicon and the marks are one file each; the
screens read \`brand.name\` and \`brand.assets\`, every tab title is written
from it at build, and a translated sentence says \`{brand}\`, filled from
\`brand.name\`; the theme takes its primary colour; the API and the workers
dress every e-mail with it (\`emailBrand()\`) and, on every stage
but prd, mark it a test. A rebrand is that folder (\`ARC-TOP-11\`,
\`gate:brand-single-source\`).

## Theme

\`packages/theme\` is the design applied over \`@turystack/react-ui\`, as
named themes declared in \`themes.json\`. It starts with one, \`web\`
(\`themes/web/theme.css\`, empty), which every web app imports as
\`${workspaceScope(context.project)}/theme/web\` from day one; another theme —
web or native — is one file and one declaration (its README).
A theme's behaviour — a floating label, a field size — is never CSS: it is
\`themes/<name>/defaults.json\`, exported as \`<theme>/defaults\` and passed to
\`TuryProvider\` by every app's root layout; the theme build refuses a selector
that fakes it.
\`packages/web-ui\` holds what every web app renders the same way — the
shell, the person's own account, the language switch — props in and events
out: each app reads and writes through its own SDK and registers its types
once.
\`packages/mobile-ui\` is its native pair, born as folders only (\`ios/MobileUI\`,
\`android/mobileui\`): its manifests and pieces arrive with the first native app.
`,
    'tsconfig.json': renderManifest({
      files: [],
      references: [
        ...ROOT_PROJECTS,
        ...(context.features.has('audit')
          ? [
              './domains/audit/tsconfig.build.json',
            ]
          : []),
        `./apps/${context.apiName}/tsconfig.build.json`,
        './apps/workers/tsconfig.build.json',
      ].map((path) => ({
        path,
      })),
    }),
  }
}
