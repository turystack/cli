import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { stripComments } from '../../../workspace/fs.js'
import { insertBefore } from '../../../workspace/markers.js'
import { DEFAULT_FEATURES, featuresOf } from '../questions/features.js'
import { generateDatabaseFiles } from './database.js'
import {
  generateInfraFiles,
  INFRA_SITES_MARKER,
  infraSiteEntry,
} from './infra.js'

const directories: string[] = []

afterEach(async () => {
  for (const directory of directories.splice(0)) {
    await rm(directory, {
      force: true,
      recursive: true,
    })
  }
})

function files(
  answers: {
    domain?: string
    features?: typeof DEFAULT_FEATURES
    hosting?: 'host' | 'managed' | 'serverless'
    stages?: string[]
  } = {},
) {
  return generateInfraFiles({
    api: 'api',
    blueprint: 'blueprint',
    domain: answers.domain ?? '',
    features: answers.features ?? DEFAULT_FEATURES,
    hosting: answers.hosting ?? 'host',
    migrate: 'pnpm -w run database:migrate',
    project: 'acme',
    region: 'us-east-1',
    seed: 'pnpm -w run database:seed',
    signIn: 'auth',
    sites: [
      'console',
      'backoffice',
    ],
    stages: answers.stages ?? [
      'prd',
    ],
    workers: 'workers',
  })
}

describe('the migration of a stage', () => {
  it('goes past the pooler when the stage has one', () => {
    const config =
      generateDatabaseFiles({
        baseLocale: 'en',
        databaseName: 'acme',
        dependencies: {},
        devDependencies: {},
        features: DEFAULT_FEATURES,
        project: 'acme',
        scope: '@acme',
      })['drizzle.config.ts'] ?? ''

    expect(config).toContain(
      "schema: envSchema('DATABASE_URL', 'DATABASE_DIRECT_URL'),",
    )
    expect(config).toContain('url: DATABASE_DIRECT_URL ?? DATABASE_URL,')
  })
})

describe('generateInfraFiles', () => {
  it('declares the API, one site per SPA with the sign-in app marked, the blueprint, and the secrets a person puts', () => {
    const source =
      files({
        hosting: 'managed',
      })['infra.ts'] ?? ''

    expect(source).toMatch(
      /^import \{\n {2}amplify,\n {2}defineInfra,[\s\S]*\} from '@turystack\/infra'\n/,
    )
    expect(source).toContain(
      "  api: service({\n    app: 'api',\n    migrate: {\n      dynamodb: {\n        command: 'pnpm -w run database:migrate:dynamodb',\n        tables: [\n          'idempotent-requests',\n        ],\n      },\n      postgres: 'pnpm -w run database:migrate:postgres',\n    },\n    seed: 'pnpm -w run database:seed',\n  }),",
    )
    expect(source).toContain(
      "    auth: site({\n      app: 'auth',\n      signIn: true,\n    }),\n    console: site({\n      app: 'console',\n    }),\n    backoffice: site({\n      app: 'backoffice',\n    }),\n    // turystack:infra-sites",
    )
    expect(source).toContain(
      "  secrets: [\n    'ACCESS_SECRET',\n    'TEST_API_KEY',\n    'TEST_EMAIL_DOMAIN',\n  ],",
    )
    expect(source).toContain('  storage: storage(),\n')
    expect(source).toContain("  project: 'acme',")
    expect(source).not.toMatch(/^ {2}repository:/m)
    expect(source.split(INFRA_SITES_MARKER)).toHaveLength(2)
  })

  it('runs the API and Postgres on one instance by default, on Fargate and RDS when managed', () => {
    const host = files()['infra.ts'] ?? ''

    expect(host.match(/^ {4}runtime: 'host',$/gmu)).toHaveLength(2)
    expect(host).toContain("    pooler: 'pgbouncer',")
    expect(host).toContain("      instanceType: 't4g.medium',")
    expect(host).toContain("    natGateways: 'host',")

    const managed =
      files({
        hosting: 'managed',
      })['infra.ts'] ?? ''

    expect(managed).toContain('  database: postgres(),\n')
    expect(managed).toContain('  network: network(),\n')
    expect(managed).not.toMatch(/'host'|PgBouncer|EC2/u)
  })

  it('runs the API as functions when serverless, with Postgres on a smaller instance', () => {
    const source =
      files({
        features: featuresOf({
          hosting: 'serverless',
        }),
        hosting: 'serverless',
      })['infra.ts'] ?? ''

    expect(source).toContain("    runtime: 'serverless',")
    expect(source.match(/^ {4}runtime: 'host',$/gmu)).toHaveLength(1)
    expect(source).toContain("    pooler: 'pgbouncer',")
    expect(source).toContain("      instanceType: 't4g.small',")
    expect(files()['infra.ts']).not.toMatch(/serverless|Lambda per/u)
  })

  it('declares a cache with Redis, and the sync of the DynamoDB tables without it', () => {
    const redis =
      files({
        features: featuresOf({
          idempotency_store: 'redis',
        }),
      })['infra.ts'] ?? ''

    expect(redis).toContain('  cache: redis(),\n')
    expect(redis).toMatch(/^ {2}redis,$/mu)
    expect(redis).toContain(
      "    migrate: {\n      postgres: 'pnpm -w run database:migrate:postgres',\n    },",
    )
    expect(redis).not.toMatch(/dynamodb/iu)

    const table = files()['infra.ts'] ?? ''

    expect(table).not.toMatch(/redis/iu)
    expect(table).toContain('<stage>-acme-idempotent-requests')
    expect(table).not.toContain('aws dynamodb')
  })

  it('declares the stages answered, a name of its own included', () => {
    expect(files()['infra.ts']).toContain("  stages: [\n    'prd',\n  ],")
    expect(
      files({
        stages: [
          'dev',
          'tst',
          'prd',
        ],
      })['infra.ts'],
    ).toContain("  stages: [\n    'dev',\n    'tst',\n    'prd',\n  ],")
  })

  it('without a domain sends no e-mail, and says so', () => {
    const source = files()['infra.ts'] ?? ''

    expect(source).not.toMatch(/^ {2}(?:domain|email)[:,]/mu)
    expect(source).toMatch(/EMAIL_FROM is unset and no e-mail\s+\* leaves/u)
  })

  it('with a domain declares a zone the bootstrap makes when the account has none, and email(), which writes EMAIL_FROM and TEST_EMAIL_DOMAIN', () => {
    const source =
      files({
        domain: 'acme.com',
      })['infra.ts'] ?? ''

    expect(source).toContain(
      "  domain: {\n    create: true,\n    zone: 'acme.com',\n  },",
    )
    expect(source).toContain('\n  email: email(),\n')
    expect(source).toContain('  defineInfra,\n  email,\n  network,')
    // The library refuses it beside email().
    expect(source).not.toContain('TEST_EMAIL_DOMAIN')
  })

  it('with an SMTP server takes the sender and the server from secrets, with no email()', () => {
    for (const domain of [
      '',
      'acme.com',
    ]) {
      const source =
        files({
          domain,
          features: featuresOf({
            email_provider: 'smtp',
          }),
        })['infra.ts'] ?? ''

      expect(source).toContain(
        "  secrets: [\n    'ACCESS_SECRET',\n    'EMAIL_FROM',\n    'SMTP_URL',\n    'TEST_API_KEY',\n    'TEST_EMAIL_DOMAIN',\n  ],",
      )
      expect(source).not.toMatch(/^ {2}email[:,]/mu)
      expect(source).not.toContain('SES')
    }

    expect(files()['infra.ts']).not.toContain('SMTP')
  })

  it('declares no sender when no account has an e-mail', () => {
    const source =
      files({
        domain: 'acme.com',
        features: featuresOf({
          contact: 'phone',
          other_contact: 'none',
        }),
      })['infra.ts'] ?? ''

    expect(source).toContain("zone: 'acme.com'")
    expect(source).not.toMatch(/\bemail\b/u)
    expect(source).toContain("    'TEST_EMAIL_DOMAIN',")
  })

  it('keeps its doc comment and its marker through the comment stripping', () => {
    const source = files()['infra.ts'] ?? ''

    expect(stripComments(source)).toBe(source)
  })

  it('typechecks infra.ts alone, against the library it imports', () => {
    expect(JSON.parse(files()['tsconfig.json'] ?? '')).toEqual({
      compilerOptions: {
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        noEmit: true,
        skipLibCheck: true,
        strict: true,
        target: 'ES2022',
        types: [],
      },
      include: [
        'infra.ts',
      ],
    })
  })

  it('takes the site add audience writes above the marker, once, quoting a name that is no identifier', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'infra-template-'))

    directories.push(directory)

    const file = join(directory, 'infra.ts')

    await writeFile(file, files()['infra.ts'] ?? '')

    for (let run = 0; run < 2; run += 1) {
      await insertBefore(file, INFRA_SITES_MARKER, infraSiteEntry('partner'))
    }

    const source = await readFile(file, 'utf8')

    expect(source).toContain(
      "    partner: site({\n      app: 'partner',\n    }),\n    // turystack:infra-sites",
    )
    expect(source.split("app: 'partner'")).toHaveLength(2)
    expect(infraSiteEntry('back-office')).toBe(
      "    'back-office': site({\n      app: 'back-office',\n    }),",
    )
  })
})
