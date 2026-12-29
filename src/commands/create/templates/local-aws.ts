import {
  databaseName,
  storageBucketName,
  workspaceScope,
} from '../../../workspace/names.js'
import type { Features } from '../questions/features.js'

// turystack-proof:pattern-data — this file emits a repository as source text.

/**
 * The local AWS a generated repository runs on a developer machine: Floci
 * (floci.io) in `docker-compose.yml`, beside Postgres, and
 * `pnpm infra:local`, which creates on it what a stage deploys for
 * `apps/workers` (`nestjs-events local`). Never AWS: the command signs with
 * the emulator's `test` keys, with no profile and no AWS config file, and the
 * library refuses any endpoint that is not this machine.
 */

/** The stage `pnpm infra:local` provisions: `local-<project>-…` on Floci. */
export const LOCAL_STAGE = 'local'

/** The region `pnpm infra:local` provisions in, and the API publishes to. */
export const LOCAL_AWS_REGION = 'us-east-1'

/** Floci, pinned: the `compat` variant ships the AWS CLI its ready hook runs. */
export const FLOCI_IMAGE = 'floci/floci:2.7.0-compat'

/** Floci's console, a sidecar it starts on first open. */
export const FLOCI_UI_IMAGE = 'floci/floci-ui:0.7.0'

/** The Lambda runtime the workers deploy with (SST's default), pinned to one build. */
export const LAMBDA_NODE_IMAGE =
  'public.ecr.aws/lambda/nodejs@sha256:1bbc096bf8f28570ea714ea69ff2ec0436373dcc49392077dd0e610099f39e12'

/**
 * Host ports, from the instance number (Postgres's own port): Floci one
 * above it, its console at `instance + 4` — after the `instance + 2` that
 * `turystack add dynamodb` takes and the `instance + 3` of `turystack add redis`.
 */
export function flociPort(instance: number): number {
  return instance + 1
}

export function flociUiPort(instance: number): number {
  return instance + 4
}

/** The API `pnpm e2e:up` leaves standing, apart from the ones `pnpm dev` and `pnpm design` run. */
export function e2eApiPort(instance: number): number {
  return instance + 5
}

/** Floci's endpoint on this machine: what `AWS_ENDPOINT_URL` names locally. */
export function localAwsEndpoint(instance: number): string {
  return `http://127.0.0.1:${flociPort(instance)}`
}

/** The bus `pnpm infra:local` creates: `<stage>-<project>-bus`, as a stage names it. */
export function localBusName(project: string): string {
  return `${LOCAL_STAGE}-${project}-bus`
}

/** The sender the workers use on Floci, which its ready hook verifies in SES. */
export function localEmailSender(project: string): string {
  return `no-reply@${project}.local`
}

/** The compose project: `<project>-<instance>`, its network `<that>_default`. */
export function composeProjectName(project: string, instance: number): string {
  return `${project}-${instance}`
}

/**
 * The storage a repository serves from Floci's S3: its bucket, and the object
 * paths anyone may read (one per public context slug, never a whole root —
 * public and private keys share a root). Absent: no bucket at all.
 */
export type LocalStorage = {
  bucket: string
  /** `users/*\/user-avatar/*`-style paths of the public contexts' objects. */
  publicPaths: readonly string[]
}

/**
 * The storage of what `create` writes: the person's photo, one folder each.
 * A new public context of `apps/api/src/storage` adds its path here.
 */
export function localStorage(project: string): LocalStorage {
  return {
    bucket: storageBucketName(project),
    publicPaths: [
      'users/*/user-avatar/*',
    ],
  }
}

export type LocalAwsContext = {
  instance: number
  project: string
  storage?: LocalStorage
}

/** The ready hook's file inside Floci, run on every start. */
const READY_HOOK = '/etc/floci/init/ready.d/10-ready.sh'

function publicReadPath(project: string): string {
  return `/etc/floci/${project}/public-read.json`
}

function hasPublicPaths(
  storage: LocalStorage | undefined,
): storage is LocalStorage {
  return storage !== undefined && storage.publicPaths.length > 0
}

/**
 * The Floci service, indented for its place under `services:`.
 * Every port on 127.0.0.1 only.
 */
export function renderLocalAwsServices(context: LocalAwsContext): string {
  const compose = composeProjectName(context.project, context.instance)
  const publicConfig = hasPublicPaths(context.storage)
    ? `      - source: storage_public_read
        target: ${publicReadPath(context.project)}
`
    : ''

  return `  # The local AWS: Floci (floci.io) answers the AWS APIs this product uses —
  # EventBridge, SQS, Lambda, Scheduler, SESv2, IAM, DynamoDB, CloudWatch
  # Logs, S3 —
  # on one port, with its console at /_floci/ui. \`pnpm infra:local\` creates
  # on it what a stage deploys for apps/workers. Lambda functions run as
  # sibling containers through the Docker socket, on this project's network
  # (so a function reaches Postgres at postgres:5432).
  # The socket gives Floci full control of this machine's Docker: it starts
  # the Lambda and console containers through it.
  floci:
    image: ${FLOCI_IMAGE}
    restart: unless-stopped
    # Floci logs every API call and streams every function's output: bounded,
    # or one E2E session leaves hundreds of thousands of lines on the disk.
    logging:
      driver: json-file
      options:
        max-size: 50m
        max-file: '3'
    ports:
      - '127.0.0.1:\${FLOCI_PORT:-${flociPort(context.instance)}}:4566'
    environment:
      FLOCI_HOSTNAME: floci
      # <the \`name:\` at the top>_default — change both together.
      FLOCI_SERVICES_LAMBDA_DOCKER_NETWORK: ${compose}_default
      # nodejs24.x — the runtime the workers deploy with (SST's default) —
      # pinned to one build of AWS's image instead of the moving :24 tag.
      FLOCI_SERVICES_LAMBDA_RUNTIME_IMAGES__NODEJS24_X__: ${LAMBDA_NODE_IMAGE}
      # Bounded warm pool: each Lambda container holds ~130 MB, and the E2E
      # setup warms every function of the stage. Only idle containers are
      # bounded, so no invocation is refused.
      FLOCI_SERVICES_LAMBDA_WARM_POOL_MAX_TOTAL: 25
      FLOCI_SERVICES_LAMBDA_WARM_POOL_MAX_PER_FUNCTION: 1
      FLOCI_SERVICES_LAMBDA_CONTAINER_IDLE_TIMEOUT_SECONDS: 600
      # Each queue's poller receives at most 10 messages per poll and invokes
      # its function one batch at a time: at the 1 s default a queue drains
      # ~10 messages/s. 250 ms quadruples that.
      FLOCI_SERVICES_LAMBDA_POLL_INTERVAL_MS: 250
      # The ready hook runs while Floci reconciles the functions left by the
      # previous run; past the 30 s default Floci shuts itself down, looping
      # restarts.
      FLOCI_INIT_HOOKS_TIMEOUT_SECONDS: 120
      # S3 enforces auth like AWS: signed requests only with test/test, an
      # anonymous GET only where a bucket policy grants it.
      FLOCI_SERVICES_S3_ENFORCE_AUTH: 'true'
      FLOCI_STORAGE_MODE: persistent
      # Metric datapoints only in memory: every function run appends to them,
      # and persisted they grow to gigabytes Floci rewrites on every boot.
      FLOCI_STORAGE_SERVICES_CLOUDWATCHMETRICS_MODE: memory
      # Persisted, every write rewrites the whole store on the path of each
      # delivery — a consumer's deduplication row in DynamoDB, a receive and a
      # delete in SQS: a write-ahead log, flushed in the background, instead.
      # Both still survive a restart.
      FLOCI_STORAGE_SERVICES_DYNAMODB_MODE: hybrid
      FLOCI_STORAGE_SERVICES_SQS_MODE: hybrid
      # The console (/_floci/ui) is a sidecar Floci starts on first open. It
      # is unauthenticated and drives every service: loopback only, on this
      # project's port and name, pinned.
      FLOCI_SERVICES_UI_BIND_ADDRESS: 127.0.0.1
      FLOCI_SERVICES_UI_CONTAINER_NAME: ${compose}-floci-ui
      FLOCI_SERVICES_UI_IMAGE: ${FLOCI_UI_IMAGE}
      FLOCI_SERVICES_UI_PORT: \${FLOCI_UI_PORT:-${flociUiPort(context.instance)}}
      FLOCI_STORAGE_PERSISTENT_PATH: /app/data
    volumes:
      - floci_data:/app/data
      - /var/run/docker.sock:/var/run/docker.sock
    configs:
      - source: floci_ready_hook
        target: ${READY_HOOK}
        mode: 0555
${publicConfig}    # Healthy only once the ready hooks finished without a failure: the
    # image's own check turns healthy after 5 s even while a hook still runs.
    healthcheck:
      test:
        - CMD
        - bash
        - -c
        - exec 3<>/dev/tcp/127.0.0.1/4566 && printf 'GET /_floci/init HTTP/1.0\\r\\n\\r\\n' >&3 && r=$$(cat <&3) && [[ $$r == *'"ready":true'* && $$r != *'"failed"'* && $$r != *'"return_code":'[1-9]* ]]
      interval: 5s
      timeout: 3s
      retries: 12
      start_period: 10s

`
}

/** Indents every line of `text` by `spaces`, as a YAML block scalar needs. */
function indent(text: string, spaces: number): string {
  const pad = ' '.repeat(spaces)

  return text
    .split('\n')
    .map((line) => (line ? `${pad}${line}` : line))
    .join('\n')
}

/** Any origin: the emulator answers this machine alone, and the signature is what lets a file in. */
const STORAGE_CORS = {
  CORSRules: [
    {
      AllowedHeaders: [
        '*',
      ],
      AllowedMethods: [
        'POST',
      ],
      AllowedOrigins: [
        '*',
      ],
    },
  ],
} as const

/** The ready hook's script: idempotent, since persistent storage keeps what it made. */
export function renderReadyHook(context: LocalAwsContext): string {
  const sender = localEmailSender(context.project)
  const storage = context.storage
  const bucketLines = storage
    ? [
        `aws s3api head-bucket --bucket ${storage.bucket} 2>/dev/null ||`,
        `  aws s3api create-bucket --bucket ${storage.bucket}`,
        '# The browser posts a file straight here, from whatever port a site answers on.',
        `aws s3api put-bucket-cors --bucket ${storage.bucket} \\`,
        `  --cors-configuration '${JSON.stringify(STORAGE_CORS)}'`,
      ]
    : []
  const publicLines = hasPublicPaths(storage)
    ? [
        '# New buckets block public policies, as on AWS: lift it so the policy applies.',
        `aws s3api delete-public-access-block --bucket ${storage.bucket}`,
        `aws s3api put-bucket-policy --bucket ${storage.bucket} \\`,
        `  --policy file://${publicReadPath(context.project)}`,
      ]
    : []

  return [
    '#!/bin/sh',
    'set -eu',
    ...bucketLines,
    ...publicLines,
    "# SES sends only from a verified identity: the workers' EMAIL_FROM on",
    '# Floci (apps/workers/docker.env). An address identity verifies at once.',
    `aws sesv2 get-email-identity --email-identity ${sender} >/dev/null 2>&1 ||`,
    `  aws sesv2 create-email-identity --email-identity ${sender}`,
    '',
  ].join('\n')
}

/** The public-read bucket policy: `s3:GetObject` on the public paths only. */
export function renderPublicReadPolicy(storage: LocalStorage): string {
  return `${JSON.stringify(
    {
      Statement: [
        {
          Action: [
            's3:GetObject',
          ],
          Effect: 'Allow',
          Principal: {
            AWS: [
              '*',
            ],
          },
          Resource: storage.publicPaths.map(
            (path) => `arn:aws:s3:::${storage.bucket}/${path}`,
          ),
        },
      ],
      Version: '2012-10-17',
    },
    null,
    2,
  )}\n`
}

/** The top-level `configs:` of `docker-compose.yml`: Floci's ready hook (and policy). */
export function renderLocalAwsConfigs(context: LocalAwsContext): string {
  const storage = context.storage
  const policy = hasPublicPaths(storage)
    ? `  storage_public_read:
    content: |
${indent(renderPublicReadPolicy(storage).trimEnd(), 6)}
`
    : ''

  const does = [
    ...(storage
      ? [
          '  # - creates the bucket, open to the uploads the sites post;',
        ]
      : []),
    ...(hasPublicPaths(storage)
      ? [
          "  # - lets anyone read only the public contexts' objects, one slug at a",
          '  #   time (storage_public_read): a new public context adds its path;',
        ]
      : []),
    "  # - verifies the workers' sender in SES.",
  ].join('\n')

  return `configs:
  # Floci's ready hook, on every start (persistent storage keeps what it
  # made, so it is idempotent):
${does}
  floci_ready_hook:
    content: |
${indent(renderReadyHook(context).trimEnd(), 6)}
${policy}`
}

/** The volume Floci keeps its state in. */
export const LOCAL_AWS_VOLUMES = [
  'floci_data',
] as const

/**
 * `apps/workers/docker.env`: what the functions read on Floci over the root
 * `.env` — only values that differ inside it, and nothing secret: the
 * Postgres credentials are `docker-compose.yml`'s own.
 */
export function renderWorkersLocalEnv(
  project: string,
  features: Features,
): string {
  const database = databaseName(project)

  return `# What the workers lambdas read on the local AWS (Floci), over the root .env:
# \`pnpm infra:local\` passes \`--env-file ../../.env --env-file docker.env\`, and
# a later file wins. Only values that differ inside Floci live here — nothing
# secret: the Postgres credentials are docker-compose.yml's own.

# The functions run as containers on the compose network: Postgres is the
# \`postgres\` service there, not 127.0.0.1.
DATABASE_URL=postgres://${database}:${database}@postgres:5432/${database}

STAGE=${LOCAL_STAGE}
NODE_ENV=development
LOG_LEVEL=info

# Floci's SES sends only from a verified identity, as SES does; the compose
# ready hook verifies this address on every start.
EMAIL_FROM=${localEmailSender(project)}
${
  features.has('smtp')
    ? `# Empty over the root .env's: on Floci no e-mail leaves for the SMTP server.
SMTP_URL=
`
    : ''
}`
}

/**
 * `apps/workers`' `infra:local`: `nestjs-events local` in an environment
 * that holds nothing of an account — no profile, no session, no AWS config or
 * credentials file, no instance metadata — and Floci's endpoint and keys.
 */
export function workersInfraLocalScript(instance: number): string {
  return onFloci(
    instance,
    `nestjs-events local --stage ${LOCAL_STAGE} --env-file ../../.env --env-file docker.env`,
  )
}

/** `apps/workers`' `test:e2e`: the handlers of the `e2e` stage on Floci, in the same isolation. */
export function workersE2eScript(instance: number): string {
  return onFloci(
    instance,
    'WORKERS_STAGE=e2e vitest run --config vitest.e2e.config.ts',
  )
}

function onFloci(instance: number, command: string): string {
  return [
    'env -u AWS_PROFILE -u AWS_DEFAULT_PROFILE -u AWS_SESSION_TOKEN',
    `AWS_ENDPOINT_URL=http://127.0.0.1:\${FLOCI_PORT:-${flociPort(instance)}}`,
    'AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test',
    `AWS_REGION=${LOCAL_AWS_REGION}`,
    'AWS_CONFIG_FILE=/dev/null AWS_SHARED_CREDENTIALS_FILE=/dev/null',
    'AWS_EC2_METADATA_DISABLED=true',
    command,
  ].join(' ')
}

/** The root's `infra:local`: the workers' dependencies built, then the workers' own. */
export function rootInfraLocalScript(
  project: string,
  workersApp: string,
): string {
  return `pnpm --filter '${workspaceScope(project)}/${workersApp}^...' run build && pnpm --filter ./apps/${workersApp} run infra:local`
}

/**
 * The events block of the root `.env` and `.env.example`: set, because a
 * running app always publishes to a bus — Floci's on a developer machine.
 */
export function renderLocalEventsEnv(context: {
  instance: number
  project: string
}): string {
  const endpoint = localAwsEndpoint(context.instance)

  return `# -----------------------------------------------------------------------------
# Events · the local AWS — required: there is no in-memory transport.
# Run \`pnpm docker:up\` and \`pnpm infra:local\` (it creates the bus, queues
# and the workers lambdas in floci): the API and the seed publish to floci's
# bus, and the lambdas send the e-mails to floci's SES
# (${endpoint}/_aws/ses). The e2e local target provisions a stage of its own
# on the same floci (e2e-${context.project}-…, on the e2e database) and
# publishes there: it needs AWS_ENDPOINT_URL, not infra:local. Without floci,
# or without these two lines, the API refuses to boot and says what to run.
# Never set AWS_ENDPOINT_URL on a stage.
# -----------------------------------------------------------------------------
EVENT_BUS_NAME=${localBusName(context.project)}
AWS_ENDPOINT_URL=${endpoint}
`
}

/** The storage block of the root `.env` and `.env.example`: Floci's S3, which its ready hook prepares. */
export function renderLocalStorageEnv(context: {
  instance: number
  project: string
}): string {
  const { bucket } = localStorage(context.project)

  return `# -----------------------------------------------------------------------------
# Storage · the files people send (a photo). The API signs each upload and the
# browser posts the file straight to the bucket: floci's S3 here, whose ready
# hook creates it. CDN_BASE_URL is the address the public files are read at.
# -----------------------------------------------------------------------------
AWS_REGION=${LOCAL_AWS_REGION}
BUCKET_NAME=${bucket}
CDN_BASE_URL=${localAwsEndpoint(context.instance)}/${bucket}
`
}
