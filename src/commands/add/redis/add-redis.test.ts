import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { writeFiles } from '../../../workspace/fs.js'
import { TURYSTACK_PACKAGES } from '../../../workspace/turystack.js'
import { DEFAULT_FEATURES } from '../../create/questions/features.js'
import { generateApiFiles } from '../../create/templates/api.js'
import { generateInfraFiles } from '../../create/templates/infra.js'
import { generatePipelineFiles } from '../../create/templates/pipeline.js'
import { generateWorkspaceFiles } from '../../create/templates/workspace.js'
import { runAddRedis } from './add-redis.js'
import type { RedisConsumer } from './redis-template.js'

const INSTANCE = 48213

/** What `create` writes at the root, the API and the pipeline declaration. */
const ROOT = generateWorkspaceFiles({
  accessSecret: 'secret',
  apiName: 'api',
  authAppUrl: 'http://auth.acme.localhost:1356',
  devDependencies: {},
  features: DEFAULT_FEATURES,
  instance: INSTANCE,
  origins: [],
  project: 'acme',
})

const API = generateApiFiles({
  audiences: [
    'console',
  ],
  baseLocale: 'en',
  dependencies: {},
  devDependencies: {},
  features: DEFAULT_FEATURES,
  instance: 54_321,
  locales: [
    'en',
  ],
  name: 'api',
  project: 'acme',
  scope: '@acme',
})

const PIPELINE =
  generatePipelineFiles({
    apps: [
      {
        kind: 'api',
        name: 'api',
      },
    ],
    domains: [
      {
        name: 'iam',
      },
    ],
    features: DEFAULT_FEATURES,
    packages: [],
    project: 'acme',
  })['pipeline.ts'] ?? ''

const INFRA =
  generateInfraFiles({
    api: 'api',
    blueprint: 'blueprint',
    domain: '',
    features: DEFAULT_FEATURES,
    hosting: 'managed',
    migrate: 'pnpm database:migrate',
    project: 'acme',
    region: 'us-east-1',
    seed: 'pnpm -w run database:seed',
    signIn: 'auth',
    sites: [
      'console',
    ],
    stages: [
      'dev',
      'prd',
    ],
    workers: 'workers',
  })['infra.ts'] ?? ''

const FILES = [
  'infra/infra.ts',
  'docker-compose.yml',
  '.env',
  '.env.example',
  'README.md',
  'pipeline/pipeline.ts',
  'apps/api/package.json',
  'apps/api/src/app.module.ts',
  'apps/api/src/config/config.schema.ts',
] as const

async function workspace(
  overrides: Record<string, string> = {},
): Promise<string> {
  const root = await mkdtemp(resolve(tmpdir(), 'turystack-add-redis-'))

  await writeFiles(root, {
    '.env': ROOT['.env'] ?? '',
    '.env.example': ROOT['.env.example'] ?? '',
    'apps/api/package.json': `${JSON.stringify(
      {
        dependencies: {
          '@turystack/nestjs-config': '^1.0.4',
          superjson: '^2.2.6',
        },
        name: '@acme/api',
      },
      null,
      2,
    )}\n`,
    'apps/api/src/app.module.ts': API['src/app.module.ts'] ?? '',
    'apps/api/src/config/config.schema.ts':
      API['src/config/config.schema.ts'] ?? '',
    'apps/api/src/modules/platform/idempotency.module.ts':
      API['src/modules/platform/idempotency.module.ts'] ?? '',
    'docker-compose.yml': ROOT['docker-compose.yml'] ?? '',
    'infra/infra.ts': INFRA,
    'package.json': ROOT['package.json'] ?? '',
    'pipeline/pipeline.ts': PIPELINE,
    'pnpm-workspace.yaml': ROOT['pnpm-workspace.yaml'] ?? '',
    'README.md': ROOT['README.md'] ?? '',
    ...overrides,
  })

  return root
}

const read = (root: string, path: string) =>
  readFile(resolve(root, path), 'utf8')

async function snapshot(root: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {}

  for (const file of FILES) {
    files[file] = await read(root, file)
  }

  return files
}

function add(root: string, consumers: RedisConsumer[] = []) {
  return runAddRedis({
    consumers,
    install: false,
    workingDirectory: root,
  })
}

beforeEach(() => {
  vi.stubEnv('TURYSTACK_LOCAL_ROOT', '')
})

describe('what create leaves out', () => {
  it('starts no Valkey and names no REDIS_* variable', () => {
    expect(ROOT['docker-compose.yml']).not.toMatch(/valkey|redis/iu)
    expect(ROOT['.env']).not.toMatch(/REDIS_|VALKEY_/u)
    expect(ROOT['.env.example']).not.toMatch(/REDIS_|VALKEY_/u)
    expect(API['src/config/config.schema.ts']).not.toContain('REDIS_URL')
  })
})

describe('runAddRedis', () => {
  it('writes Valkey on 127.0.0.1 at the instance port + 3, its volume, the env and the README', async () => {
    const root = await workspace()
    const before = await snapshot(root)

    await add(root)

    const compose = await read(root, 'docker-compose.yml')

    expect(compose).toContain(
      [
        '  valkey:',
        '    image: valkey/valkey:9.1.4-alpine',
        '    restart: unless-stopped',
        '    ports:',
        `      - '127.0.0.1:$${'{'}VALKEY_PORT:-${INSTANCE + 3}}:6379'`,
        '    volumes:',
        '      - valkey_data:/data',
      ].join('\n'),
    )
    expect(compose.indexOf('  valkey:')).toBeLessThan(
      compose.indexOf('  # turystack:compose-services'),
    )
    expect(compose).toMatch(
      /\nvolumes:\n {2}postgres_data:\n {2}floci_data:\n {2}valkey_data:\n$/u,
    )

    for (const file of [
      '.env',
      '.env.example',
    ]) {
      expect(await read(root, file)).toMatch(
        new RegExp(`^REDIS_URL=redis://127\\.0\\.0\\.1:${INSTANCE + 3}$`, 'mu'),
      )
    }

    expect(await read(root, 'README.md')).toMatch(/^## Redis$/mu)

    // Without --for nothing else moves: no library, no pipeline service.
    const after = await snapshot(root)

    for (const file of [
      'infra/infra.ts',
      'pipeline/pipeline.ts',
      'apps/api/package.json',
      'apps/api/src/app.module.ts',
      'apps/api/src/config/config.schema.ts',
    ] as const) {
      expect(after[file]).toBe(before[file])
    }
  })

  it('changes nothing when run a second time', async () => {
    const root = await workspace()

    await add(root)

    const once = await snapshot(root)

    await add(root)

    expect(await snapshot(root)).toEqual(once)
    expect(once['docker-compose.yml']?.split('  valkey:')).toHaveLength(2)
    expect(once['docker-compose.yml']?.split('  valkey_data:')).toHaveLength(2)
    expect(once['.env']?.split('REDIS_URL=')).toHaveLength(2)
    expect(once['README.md']?.split('## Redis')).toHaveLength(2)
  })

  it('keeps a REDIS_URL the person already set', async () => {
    const root = await workspace({
      '.env': `${ROOT['.env']}REDIS_URL=redis://127.0.0.1:6379\n`,
    })

    await add(root)

    const env = await read(root, '.env')

    expect(env.split('REDIS_URL=')).toHaveLength(2)
    expect(env).toContain('REDIS_URL=redis://127.0.0.1:6379')
  })

  it('writes nothing over the idempotency keys the project already keeps in DynamoDB', async () => {
    const root = await workspace()

    await expect(
      add(root, [
        'idempotency',
      ]),
    ).rejects.toThrow('IdempotencyModule is registered on DynamoDB')
    expect(await read(root, '.env')).not.toContain('REDIS_URL')
  })

  it('--for registers each library asked for in apps/api on Redis, once', async () => {
    const root = await workspace()
    const asked: RedisConsumer[] = [
      'cache',
      'lock',
      'rate-limit',
    ]

    await add(root, asked)

    const manifest = JSON.parse(await read(root, 'apps/api/package.json'))

    expect(manifest.dependencies).toMatchObject({
      '@turystack/nestjs-cache': `^${TURYSTACK_PACKAGES['@turystack/nestjs-cache']?.version}`,
      '@turystack/nestjs-lock': `^${TURYSTACK_PACKAGES['@turystack/nestjs-lock']?.version}`,
      '@turystack/nestjs-rate-limit': `^${TURYSTACK_PACKAGES['@turystack/nestjs-rate-limit']?.version}`,
      ioredis: '^5.0.0',
      superjson: '^2.2.6',
    })
    expect(Object.keys(manifest.dependencies)).toEqual(
      Object.keys(manifest.dependencies).sort(),
    )

    const schema = await read(root, 'apps/api/src/config/config.schema.ts')

    expect(schema).toContain("'REDIS_URL',")

    const appModule = await read(root, 'apps/api/src/app.module.ts')

    // Without the adapter's name each library would take DynamoDB.
    for (const [name, module] of [
      [
        'cache',
        'Cache',
      ],
      [
        'lock',
        'Lock',
      ],
      [
        'rate-limit',
        'RateLimit',
      ],
    ] as const) {
      expect(
        await read(root, `apps/api/src/modules/platform/${name}.module.ts`),
      ).toContain(
        `    ${module}Module.register((config) => ({\n      adapter: 'redis',\n      redis: {\n        url: config.get('REDIS_URL'),\n      },\n    })),`,
      )
      expect(appModule).toContain(
        `import { ${module}PlatformModule } from '@/modules/platform/${name}.module.js'`,
      )
      expect(appModule.indexOf(`    ${module}PlatformModule,`)).toBeLessThan(
        appModule.indexOf('// turystack:modules'),
      )
    }

    expect(await read(root, 'pipeline/pipeline.ts')).toMatch(
      /redis: '9\.1\.4-alpine'/u,
    )

    const infra = await read(root, 'infra/infra.ts')

    expect(infra).toContain('  postgres,\n  redis,\n  service,')
    expect(infra).toContain('  cache: redis(),\n  database: postgres(')

    const once = await snapshot(root)

    await add(root, asked)

    expect(await snapshot(root)).toEqual(once)
    expect(
      once['apps/api/src/app.module.ts']?.split('CachePlatformModule'),
    ).toHaveLength(3)
  })

  it('--for lock brings no other library', async () => {
    const root = await workspace()

    await add(root, [
      'lock',
    ])

    expect(await read(root, 'apps/api/package.json')).not.toContain(
      '@turystack/nestjs-cache',
    )
    expect(await read(root, 'apps/api/src/app.module.ts')).not.toContain(
      'CachePlatformModule',
    )
  })

  it('keeps the cache the stages already have', async () => {
    const declared = INFRA.replace(
      '  database: postgres(',
      "  cache: redis({\n    nodeType: 'cache.t4g.small',\n  }),\n  database: postgres(",
    )
    const root = await workspace({
      'infra/infra.ts': declared,
    })

    await add(root, [
      'lock',
    ])

    expect(await read(root, 'infra/infra.ts')).toBe(declared)
  })

  it('writes nothing when it cannot declare the stages’ Redis', async () => {
    const root = await workspace({
      'infra/infra.ts': 'export default {}\n',
    })
    const before = await snapshot(root)

    await expect(
      add(root, [
        'cache',
      ]),
    ).rejects.toThrow('declare `cache: redis()` by hand')
    expect(await snapshot(root)).toEqual(before)
  })

  it('refuses outside a workspace', async () => {
    const outside = await mkdtemp(resolve(tmpdir(), 'turystack-no-workspace-'))

    await expect(add(outside)).rejects.toThrow(
      'Not inside a Turystack monorepo',
    )
  })

  it('writes nothing when a file it edits is not ready', async () => {
    const root = await workspace({
      'apps/api/src/app.module.ts': (API['src/app.module.ts'] ?? '').replace(
        '// turystack:modules',
        '',
      ),
    })
    const before = await snapshot(root)

    await expect(
      add(root, [
        'cache',
      ]),
    ).rejects.toThrow(
      /Nothing was written: add redis needs these first\.\n.*turystack:modules/u,
    )
    expect(await snapshot(root)).toEqual(before)
  })
})
