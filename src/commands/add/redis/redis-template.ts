import { renderPlatformModule } from '../../../workspace/api-modules.js'

/**
 * Valkey, pinned: the Redis-compatible server `docker-compose.yml` runs. The
 * libraries that read `REDIS_URL` speak the Redis protocol through ioredis,
 * which Valkey answers unchanged.
 */
export const VALKEY_TAG = '9.1.4-alpine'

export const VALKEY_IMAGE = `valkey/valkey:${VALKEY_TAG}`

/** The service's name in the compose file. */
export const REDIS_SERVICE = 'valkey'

/** The volume Valkey keeps its data in. */
export const REDIS_VOLUME = 'valkey_data'

/** The env name every Redis-backed library reads (the nestjs-config catalog's). */
export const REDIS_ENV = 'REDIS_URL'

/** The title of the env section `add redis` appends. */
export const REDIS_ENV_TITLE =
  'Redis · Valkey, the local server in docker-compose.yml'

/**
 * The host port: the repository's instance number plus three — Postgres is
 * the instance, Floci plus one, `add dynamodb` plus two, Floci's console plus
 * four — so two repositories on one machine never share it.
 */
export function redisPort(instance: number): number {
  return instance + 3
}

/** `REDIS_URL` on this machine: the loopback port compose publishes. */
export function localRedisUrl(instance: number): string {
  return `redis://127.0.0.1:${redisPort(instance)}`
}

/**
 * The compose service, indented for its place under `services:`, with the
 * blank line that separates it from the next one. Loopback only, like every
 * other port the repository publishes.
 */
export function renderComposeService(instance: number): string {
  return [
    '  # Valkey, the Redis-compatible server the libraries that read REDIS_URL',
    '  # (nestjs-cache, nestjs-lock, nestjs-idempotency, nestjs-rate-limit) use.',
    `  ${REDIS_SERVICE}:`,
    `    image: ${VALKEY_IMAGE}`,
    '    restart: unless-stopped',
    '    ports:',
    `      - '127.0.0.1:\${VALKEY_PORT:-${redisPort(instance)}}:6379'`,
    '    volumes:',
    `      - ${REDIS_VOLUME}:/data`,
    '    healthcheck:',
    "      test: ['CMD', 'valkey-cli', 'ping']",
    '      interval: 10s',
    '      timeout: 5s',
    '      retries: 5',
    '',
  ].join('\n')
}

/** Whether `services:` of a compose file already has a `valkey` entry. */
export function composeDeclaresService(compose: string): boolean {
  return new RegExp(`^  ${REDIS_SERVICE}:[ \\t]*$`, 'mu').test(compose)
}

/**
 * The compose file with `valkey_data:` in its top-level `volumes:` — at the
 * end of that block, or in a new one at the end of the file — or `undefined`
 * when it is already declared there.
 */
export function withRedisVolume(compose: string): string | undefined {
  const lines = compose.split('\n')
  const start = lines.findIndex((line) => /^volumes:[ \t]*$/u.test(line))

  if (start === -1) {
    const base = compose.endsWith('\n') ? compose : `${compose}\n`

    return `${base}\nvolumes:\n  ${REDIS_VOLUME}:\n`
  }

  let last = start

  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? ''

    if (/^[ \t]+\S/u.test(line)) {
      last = index
      continue
    }

    if (line.trim() === '') {
      continue
    }

    break
  }

  const declared = lines
    .slice(start + 1, last + 1)
    .some((line) => new RegExp(`^  ${REDIS_VOLUME}:`, 'u').test(line))

  if (declared) {
    return undefined
  }

  lines.splice(last + 1, 0, `  ${REDIS_VOLUME}:`)

  return lines.join('\n')
}

const RULE =
  '# -----------------------------------------------------------------------------'

/**
 * `source` with the Redis section appended — or `undefined` when it already
 * sets `REDIS_URL`, whose value stays the person's.
 */
export function withRedisEnv(
  source: string,
  instance: number,
): string | undefined {
  const declared = new RegExp(`^${REDIS_ENV}=`, 'mu').test(source)

  if (declared) {
    return undefined
  }

  const section = [
    RULE,
    `# ${REDIS_ENV_TITLE}`,
    RULE,
    '# Read by the libraries registered with the redis adapter (nestjs-cache,',
    '# lock, idempotency, rate-limit). On a stage, the managed Redis/Valkey URL.',
    `${REDIS_ENV}=${localRedisUrl(instance)}`,
    '',
  ].join('\n')

  if (source.length === 0) {
    return section
  }

  const separator = source.endsWith('\n\n')
    ? ''
    : source.endsWith('\n')
      ? '\n'
      : '\n\n'

  return `${source}${separator}${section}`
}

/** The libraries `--for` registers in apps/api. */
export const REDIS_CONSUMERS = [
  'cache',
  'lock',
  'idempotency',
  'rate-limit',
] as const

export type RedisConsumer = (typeof REDIS_CONSUMERS)[number]

/**
 * What one consumer needs registered: the library and its module. Each opens
 * its own connection, on a storage of its own, and none needs another.
 */
export const CONSUMER_MODULES: Record<
  RedisConsumer,
  {
    library: string
    module: string
  }
> = {
  cache: {
    library: '@turystack/nestjs-cache',
    module: 'CacheModule',
  },
  idempotency: {
    library: '@turystack/nestjs-idempotency',
    module: 'IdempotencyModule',
  },
  lock: {
    library: '@turystack/nestjs-lock',
    module: 'LockModule',
  },
  'rate-limit': {
    library: '@turystack/nestjs-rate-limit',
    module: 'RateLimitModule',
  },
}

/** The consumers asked for, once each, in registration order. */
export function resolveConsumers(
  asked: readonly RedisConsumer[],
): RedisConsumer[] {
  return REDIS_CONSUMERS.filter((consumer) => asked.includes(consumer))
}

/** The library's module of the API, on Redis. */
export function renderConsumerModule(consumer: RedisConsumer): string {
  const { library, module } = CONSUMER_MODULES[consumer]

  return renderPlatformModule(
    consumer,
    [
      `import { ${module} } from '${library}'`,
    ],
    `    ${module}.register((config) => ({
      adapter: 'redis',
      redis: {
        url: config.get('${REDIS_ENV}'),
      },
    })),`,
  )
}

/** Why a consumer already registered cannot go to Redis by itself, or `undefined`. */
export function consumerConflict(
  consumer: RedisConsumer,
  source: string,
): string | undefined {
  const onDynamodb = /^\s*dynamodb:/mu.test(source)

  if (!onDynamodb) {
    return undefined
  }

  return `${CONSUMER_MODULES[consumer].module} is registered on DynamoDB — replace its options by \`adapter: 'redis', redis: { url: config.get('${REDIS_ENV}') }\` by hand, or leave ${consumer} out of --for`
}

/**
 * The API's config schema with `REDIS_URL` in its `envSchema(…)` list — or
 * `undefined` when it already names it — or why it cannot be.
 */
export function withRedisInConfigSchema(source: string):
  | {
      problem: string
    }
  | {
      source: string
    }
  | undefined {
  if (source.includes(`'${REDIS_ENV}'`)) {
    return undefined
  }

  const open = source.indexOf('...envSchema(')

  if (open === -1) {
    return {
      problem:
        "no `...envSchema(` in the config schema — add 'REDIS_URL' to it by hand",
    }
  }

  const close = /\n([ \t]*)\),?/u.exec(source.slice(open))

  if (!close) {
    return {
      problem:
        "the config schema's `envSchema(` is not closed — add 'REDIS_URL' to it by hand",
    }
  }

  const at = open + close.index
  const itemIndent = `${close[1] ?? ''}  `

  return {
    source: `${source.slice(0, at)}\n${itemIndent}'${REDIS_ENV}',${source.slice(at)}`,
  }
}

/**
 * The infra declaration with `cache: redis()`, what gives a stage its Redis
 * and writes its REDIS_URL — or `undefined` when it already declares one — or
 * why it cannot be.
 */
export function withRedisInInfra(source: string):
  | {
      problem: string
    }
  | {
      source: string
    }
  | undefined {
  if (/^[ \t]*cache:/mu.test(source)) {
    return undefined
  }

  const imported = /import\s*\{([^}]*)\}\s*from\s*'@turystack\/infra'/u.exec(
    source,
  )
  const database = /^([ \t]*)database:/mu.exec(source)

  if (!(imported && database)) {
    return {
      problem:
        'no import from @turystack/infra or no `database:` in defineInfra — declare `cache: redis()` by hand',
    }
  }

  const names = [
    ...new Set([
      ...(imported[1] ?? '')
        .split(',')
        .map((name) => name.trim())
        .filter(Boolean),
      'redis',
    ]),
  ].sort((left, right) => left.localeCompare(right))
  const declared = `${source.slice(0, database.index)}${database[1]}cache: redis(),\n${source.slice(database.index)}`

  return {
    source: declared.replace(
      imported[0],
      () =>
        `import {\n${names.map((name) => `  ${name},`).join('\n')}\n} from '@turystack/infra'`,
    ),
  }
}
