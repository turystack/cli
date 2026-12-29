import { describe, expect, it } from 'vitest'

import { apiModulesOf } from '../../../testing/api-modules.js'
import { apiPackageOf } from '../dependencies.js'
import { type Features, featuresOf } from '../questions/features.js'
import type { Answers } from '../questions/types.js'
import { generateApiFiles } from './api.js'
import { idempotencyTable } from './idempotency.js'

function apiOf(features: Features) {
  return generateApiFiles({
    audiences: [
      'console',
    ],
    baseLocale: 'en',
    dependencies: {},
    devDependencies: {},
    features,
    instance: 54_321,
    locales: [
      'en',
    ],
    name: 'api',
    project: 'acme',
    scope: '@acme',
  })
}

const TENANCIES: Answers['tenancy'][] = [
  'organizations',
  'users',
  'workspaces',
]

describe('the idempotency of the API', () => {
  it('names the table as the library does', () => {
    expect(idempotencyTable('prd', 'acme')).toBe('prd-acme-idempotent-requests')
  })

  it.each(TENANCIES)('holds every creation, with %s', (tenancy) => {
    const files = apiOf(
      featuresOf({
        tenancy,
      }),
    )

    expect(files['src/modules/platform/idempotency.module.ts']).toContain(
      'provide: APP_INTERCEPTOR,\n      useClass: IdempotentCreationInterceptor,',
    )
    expect(files).toHaveProperty([
      'src/idempotency/idempotent-creation.interceptor.ts',
    ])
  })

  it('keeps the keys in DynamoDB by default, with no word of Redis', () => {
    const features = featuresOf({})
    const files = apiOf(features)
    const appModule = apiModulesOf(files)

    expect(appModule).toContain(
      "const tablePrefix = `${config.get('STAGE')}-acme-`",
    )
    expect(appModule).toContain('new DynamoDBClient(')
    expect(JSON.stringify(files)).not.toMatch(/REDIS_URL|ioredis/u)
    expect(apiPackageOf(features).dependencies).toHaveProperty([
      '@aws-sdk/client-dynamodb',
    ])
    expect(apiPackageOf(features).dependencies).not.toHaveProperty('ioredis')
  })

  it('keeps them in Redis when asked, with no word of DynamoDB', () => {
    const features = featuresOf({
      idempotency_store: 'redis',
    })
    const files = apiOf(features)

    expect(files['src/modules/platform/idempotency.module.ts']).toContain(
      "adapter: 'redis',\n      redis: {\n        url: config.get('REDIS_URL'),",
    )
    expect(apiModulesOf(files)).not.toMatch(/dynamodb/iu)
    expect(files['src/config/config.schema.ts']).toContain("    'REDIS_URL',")
    expect(apiPackageOf(features).dependencies).toHaveProperty('ioredis')
  })
})

describe('the API on Lambda', () => {
  it.each(TENANCIES)('cuts the same app in functions, with %s', (tenancy) => {
    const features = featuresOf({
      hosting: 'serverless',
      tenancy,
    })
    const files = apiOf(features)

    expect(files['src/serverless.ts']).toContain('module: AppModule,')
    expect(files['src/app.module.ts']).not.toMatch(
      /AudienceModule|turystack:audience-modules/u,
    )
    expect(files['src/modules/platform/server.module.ts']).toContain(
      '    AuthAudienceModule,',
    )
    expect(files['src/main.ts']).toContain('Server.create(ServerModule')
    expect(files['src/main.ts']).toContain('origins: corsOrigins(config),')
    expect(files['src/config/cors-origins.ts']).toContain(
      "config.get('CONSOLE_ORIGIN'),",
    )
    expect(apiPackageOf(features).turystack).toContain(
      '@turystack/nestjs-serverless',
    )
  })

  it('leaves no trace on a server', () => {
    const features = featuresOf({})
    const files = apiOf(features)

    expect(JSON.stringify(files)).not.toMatch(
      /ServerModule|corsOrigins|serverless|dist-functions/u,
    )
    expect(files['src/app.module.ts']).toContain('    AuthAudienceModule,')
    expect(apiPackageOf(features).turystack).not.toContain(
      '@turystack/nestjs-serverless',
    )
  })
})
