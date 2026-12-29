import { describe, expect, it } from 'vitest'

import {
  composeDeclaresService,
  consumerConflict,
  localRedisUrl,
  redisPort,
  renderComposeService,
  renderConsumerModule,
  resolveConsumers,
  withRedisEnv,
  withRedisInConfigSchema,
  withRedisVolume,
} from './redis-template.js'

const INSTANCE = 48213

describe('the Valkey service', () => {
  it('publishes on 127.0.0.1 at the instance + 3, with a volume and a health check', () => {
    const service = renderComposeService(INSTANCE)

    expect(redisPort(INSTANCE)).toBe(48216)
    expect(service).toContain(
      '  valkey:\n    image: valkey/valkey:9.1.4-alpine\n',
    )
    expect(service).toContain(
      `      - '127.0.0.1:$${'{'}VALKEY_PORT:-48216}:6379'`,
    )
    expect(service).toContain('      - valkey_data:/data')
    expect(service).toContain("      test: ['CMD', 'valkey-cli', 'ping']")
    expect(service).not.toMatch(/^ {6}- '\$\{/mu)
    expect(composeDeclaresService(`services:\n${service}`)).toBe(true)
    expect(composeDeclaresService('services:\n  valkey-ui:\n')).toBe(false)
  })

  it('adds valkey_data at the end of volumes, once', () => {
    const compose =
      'services:\n  postgres:\n    image: x\n\nvolumes:\n  postgres_data:\n  floci_data:\n'
    const next = withRedisVolume(compose)

    expect(next).toBe(
      'services:\n  postgres:\n    image: x\n\nvolumes:\n  postgres_data:\n  floci_data:\n  valkey_data:\n',
    )
    expect(withRedisVolume(next ?? '')).toBeUndefined()
  })

  it('opens a volumes block when the file has none', () => {
    expect(withRedisVolume('services:\n  postgres:\n    image: x\n')).toBe(
      'services:\n  postgres:\n    image: x\n\nvolumes:\n  valkey_data:\n',
    )
  })
})

describe('withRedisEnv', () => {
  it('appends REDIS_URL on the loopback port, and keeps a value already set', () => {
    const next = withRedisEnv('NODE_ENV=development\n', INSTANCE) ?? ''

    expect(localRedisUrl(INSTANCE)).toBe('redis://127.0.0.1:48216')
    expect(next).toMatch(/^REDIS_URL=redis:\/\/127\.0\.0\.1:48216$/mu)
    expect(next.startsWith('NODE_ENV=development\n\n#')).toBe(true)
    expect(withRedisEnv(next, INSTANCE)).toBeUndefined()
    expect(
      withRedisEnv('REDIS_URL=redis://cache.acme.com:6379\n', INSTANCE),
    ).toBeUndefined()
  })
})

describe('resolveConsumers', () => {
  it('takes only what was asked, once, in registration order', () => {
    expect(resolveConsumers([])).toEqual([])
    expect(
      resolveConsumers([
        'rate-limit',
        'lock',
        'rate-limit',
      ]),
    ).toEqual([
      'lock',
      'rate-limit',
    ])
  })
})

describe('the module of a consumer', () => {
  it('names the adapter, without which the library takes DynamoDB', () => {
    const module = renderConsumerModule('rate-limit')

    expect(module).toContain('export class RateLimitPlatformModule {}')
    expect(module).toContain(
      "    RateLimitModule.register((config) => ({\n      adapter: 'redis',\n      redis: {\n        url: config.get('REDIS_URL'),\n      },\n    })),",
    )
  })

  it('answers why when the idempotency keys already live in DynamoDB', () => {
    expect(
      consumerConflict(
        'idempotency',
        "      return {\n        dynamodb: {\n          tablePrefix: 'dev-acme-',\n",
      ),
    ).toContain('IdempotencyModule is registered on DynamoDB')
    expect(
      consumerConflict('idempotency', renderConsumerModule('idempotency')),
    ).toBeUndefined()
    expect(consumerConflict('cache', '')).toBeUndefined()
  })
})

describe('withRedisInConfigSchema', () => {
  const SCHEMA =
    "export const configSchema = defineConfigSchema({\n  ...envSchema(\n    'NODE_ENV',\n    'AWS_ENDPOINT_URL',\n  ),\n  CONSOLE_ORIGIN: ORIGIN_SCHEMA,\n})\n"

  it("adds 'REDIS_URL' at the end of envSchema, once", () => {
    const edit = withRedisInConfigSchema(SCHEMA)

    expect(edit).toEqual({
      source: SCHEMA.replace(
        "    'AWS_ENDPOINT_URL',\n",
        "    'AWS_ENDPOINT_URL',\n    'REDIS_URL',\n",
      ),
    })
    expect(
      withRedisInConfigSchema(edit && 'source' in edit ? edit.source : ''),
    ).toBeUndefined()
  })

  it('answers why when there is no envSchema', () => {
    expect(
      withRedisInConfigSchema('export const configSchema = {}\n'),
    ).toHaveProperty('problem')
  })
})
