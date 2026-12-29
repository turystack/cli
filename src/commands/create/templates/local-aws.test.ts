import { describe, expect, it } from 'vitest'

import {
  DYNAMODB_SERVICE,
  dynamodbPort,
} from '../../add/dynamodb/dynamodb-template.js'
import { redisPort } from '../../add/redis/redis-template.js'
import { DEFAULT_FEATURES } from '../questions/features.js'
import {
  flociPort,
  flociUiPort,
  localAwsEndpoint,
  localBusName,
  renderLocalAwsConfigs,
  renderLocalAwsServices,
  renderLocalEventsEnv,
  renderPublicReadPolicy,
  renderReadyHook,
  renderWorkersLocalEnv,
  rootInfraLocalScript,
  workersInfraLocalScript,
} from './local-aws.js'

const CONTEXT = {
  instance: 48213,
  project: 'acme',
}

const STORAGE = {
  bucket: 'acme-local',
  publicPaths: [
    'users/*/user-avatar/*',
    'organizations/*/organization-logo/*',
  ],
}

describe('local AWS ports', () => {
  it('takes the ports around the instance without the ones add dynamodb and add redis use', () => {
    const ports = [
      CONTEXT.instance,
      flociPort(CONTEXT.instance),
      redisPort(CONTEXT.instance),
      flociUiPort(CONTEXT.instance),
      dynamodbPort(CONTEXT.instance),
    ]

    expect(new Set(ports).size).toBe(ports.length)
    expect(localAwsEndpoint(CONTEXT.instance)).toBe('http://127.0.0.1:48214')
    expect(DYNAMODB_SERVICE).toBe('dynamodb')
  })
})

describe('renderLocalAwsServices', () => {
  const services = renderLocalAwsServices(CONTEXT)

  it('runs Floci on 127.0.0.1 only, on its instance ports — and no Valkey: add redis writes it', () => {
    expect(services).toContain(
      `      - '127.0.0.1:$${'{'}FLOCI_PORT:-48214}:4566'`,
    )
    expect(services).not.toMatch(/valkey|redis|6379/iu)
    expect(services).toContain(
      `FLOCI_SERVICES_UI_PORT: $${'{'}FLOCI_UI_PORT:-48217}`,
    )
    expect(services).toContain('FLOCI_SERVICES_UI_BIND_ADDRESS: 127.0.0.1')
    expect(services).not.toMatch(/^ {6}- '\$\{/mu)
  })

  it("runs the functions on the compose project's own network, with a pinned runtime", () => {
    expect(services).toContain(
      'FLOCI_SERVICES_LAMBDA_DOCKER_NETWORK: acme-48213_default',
    )
    expect(services).toContain(
      'FLOCI_SERVICES_UI_CONTAINER_NAME: acme-48213-floci-ui',
    )
    expect(services).toMatch(
      /FLOCI_SERVICES_LAMBDA_RUNTIME_IMAGES__NODEJS24_X__: public\.ecr\.aws\/lambda\/nodejs@sha256:[0-9a-f]{64}/u,
    )
    expect(services).toContain("FLOCI_SERVICES_S3_ENFORCE_AUTH: 'true'")
  })

  it('writes the stores of each delivery in the background, DynamoDB and SQS alike', () => {
    expect(services).toContain('FLOCI_STORAGE_SERVICES_DYNAMODB_MODE: hybrid')
    expect(services).toContain('FLOCI_STORAGE_SERVICES_SQS_MODE: hybrid')
  })

  it('mounts the ready hook, and turns healthy only after it succeeded', () => {
    expect(services).toContain('source: floci_ready_hook')
    expect(services).toContain('target: /etc/floci/init/ready.d/10-ready.sh')
    expect(services).toContain('GET /_floci/init HTTP/1.0\\r\\n\\r\\n')
    expect(services).toContain(`$$r != *'"failed"'*`)
    expect(services).not.toContain('storage_public_read')
  })

  it('mounts the public-read policy only when there are public paths', () => {
    expect(
      renderLocalAwsServices({
        ...CONTEXT,
        storage: STORAGE,
      }),
    ).toContain('target: /etc/floci/acme/public-read.json')
    expect(
      renderLocalAwsServices({
        ...CONTEXT,
        storage: {
          bucket: 'acme-local',
          publicPaths: [],
        },
      }),
    ).not.toContain('storage_public_read')
  })
})

describe('renderReadyHook', () => {
  it('verifies the workers sender in SES, and touches no bucket without storage', () => {
    const hook = renderReadyHook(CONTEXT)

    expect(hook.startsWith('#!/bin/sh\nset -eu\n')).toBe(true)
    expect(hook).toContain(
      'aws sesv2 get-email-identity --email-identity no-reply@acme.local >/dev/null 2>&1 ||\n  aws sesv2 create-email-identity --email-identity no-reply@acme.local',
    )
    expect(hook).not.toContain('s3api')
  })

  it('creates no table: the migration does, as on a stage', () => {
    expect(renderReadyHook(CONTEXT)).not.toContain('dynamodb')
  })

  it('creates the bucket idempotently and grants the public paths only', () => {
    const hook = renderReadyHook({
      ...CONTEXT,
      storage: STORAGE,
    })

    expect(hook).toContain(
      'aws s3api head-bucket --bucket acme-local 2>/dev/null ||\n  aws s3api create-bucket --bucket acme-local',
    )
    expect(hook).toContain(
      'aws s3api put-bucket-policy --bucket acme-local \\\n  --policy file:///etc/floci/acme/public-read.json',
    )
    expect(
      renderReadyHook({
        ...CONTEXT,
        storage: {
          bucket: 'acme-local',
          publicPaths: [],
        },
      }),
    ).not.toContain('put-bucket-policy')
  })

  it('reads the object of a public path, never a whole root', () => {
    const policy = JSON.parse(renderPublicReadPolicy(STORAGE)) as {
      Statement: {
        Action: string[]
        Resource: string[]
      }[]
    }

    expect(policy.Statement).toHaveLength(1)
    expect(policy.Statement[0]?.Action).toEqual([
      's3:GetObject',
    ])
    expect(policy.Statement[0]?.Resource).toEqual([
      'arn:aws:s3:::acme-local/users/*/user-avatar/*',
      'arn:aws:s3:::acme-local/organizations/*/organization-logo/*',
    ])
  })
})

describe('renderLocalAwsConfigs', () => {
  it('holds the hook as a block scalar, indented under its content', () => {
    const configs = renderLocalAwsConfigs(CONTEXT)

    expect(configs.startsWith('configs:\n')).toBe(true)
    expect(configs).toContain(
      '  floci_ready_hook:\n    content: |\n      #!/bin/sh\n      set -eu\n',
    )
    expect(configs).not.toContain('storage_public_read')
  })

  it('adds the policy config with storage that has public paths', () => {
    const configs = renderLocalAwsConfigs({
      ...CONTEXT,
      storage: STORAGE,
    })

    expect(configs).toContain(
      '  storage_public_read:\n    content: |\n      {\n',
    )
    expect(configs).toContain(
      '  # - creates the bucket, open to the uploads the sites post;',
    )
  })
})

describe('the workers on Floci', () => {
  it('runs nestjs-events local with Floci keys only, no profile and no AWS file', () => {
    expect(workersInfraLocalScript(48213)).toBe(
      `env -u AWS_PROFILE -u AWS_DEFAULT_PROFILE -u AWS_SESSION_TOKEN AWS_ENDPOINT_URL=http://127.0.0.1:$${'{'}FLOCI_PORT:-48214} AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test AWS_REGION=us-east-1 AWS_CONFIG_FILE=/dev/null AWS_SHARED_CREDENTIALS_FILE=/dev/null AWS_EC2_METADATA_DISABLED=true nestjs-events local --stage local --env-file ../../.env --env-file docker.env`,
    )
  })

  it("builds the workers' dependencies at the root, then runs the workers' own", () => {
    expect(rootInfraLocalScript('acme', 'workers')).toBe(
      "pnpm --filter '@acme/workers^...' run build && pnpm --filter ./apps/workers run infra:local",
    )
  })

  it('points the functions at the compose Postgres and the verified sender', () => {
    const env = renderWorkersLocalEnv('acme-shop', DEFAULT_FEATURES)

    expect(env).toContain(
      'DATABASE_URL=postgres://acme_shop:acme_shop@postgres:5432/acme_shop',
    )
    expect(env).toContain('EMAIL_FROM=no-reply@acme-shop.local')
    expect(
      renderReadyHook({
        instance: 48213,
        project: 'acme-shop',
      }),
    ).toContain('no-reply@acme-shop.local')
  })
})

describe('renderLocalEventsEnv', () => {
  it('sets both lines — a running app has no in-memory bus — and names what to run', () => {
    const env = renderLocalEventsEnv(CONTEXT)

    expect(env).toMatch(
      new RegExp(`^EVENT_BUS_NAME=${localBusName('acme')}$`, 'mu'),
    )
    expect(env).toMatch(/^AWS_ENDPOINT_URL=http:\/\/127\.0\.0\.1:48214$/mu)
    expect(env).toContain('Never set AWS_ENDPOINT_URL on a stage.')
    expect(env).toContain('`pnpm docker:up` and `pnpm infra:local`')
    expect(env).not.toContain('in memory')
    expect(localBusName('acme')).toBe('local-acme-bus')
  })
})
