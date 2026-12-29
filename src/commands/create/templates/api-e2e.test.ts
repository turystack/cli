import { describe, expect, it } from 'vitest'

import { DEFAULT_FEATURES, featuresOf } from '../questions/features.js'
import { E2E_SCRIPTS, generateApiE2eFiles } from './api-e2e.js'

const files = generateApiE2eFiles({
  features: DEFAULT_FEATURES,
  instance: 54_320,
  project: 'acme',
})

describe('the E2E suite of the API: one suite, two targets', () => {
  it('holds a stage to the contract, but not one whose functions publish no OpenAPI', () => {
    const onLambda = generateApiE2eFiles({
      features: featuresOf({
        hosting: 'serverless',
      }),
      instance: 54_320,
      project: 'acme',
    })
    const contract = "contract: './src/contract/contract.ts',"

    for (const config of [
      'vitest.e2e.full.config.ts',
      'vitest.smoke.config.ts',
    ]) {
      expect(files[config]).toContain(contract)
      expect(onLambda[config]).not.toContain(contract)
    }

    expect(onLambda['vitest.e2e.config.ts']).toContain(contract)
  })

  it('runs the local target, the smoke and the full suite by their own configs', () => {
    expect(E2E_SCRIPTS).toEqual({
      'e2e:down':
        'env -u AWS_PROFILE -u AWS_DEFAULT_PROFILE -u AWS_SESSION_TOKEN tsx e2e/support/standing.ts down',
      'e2e:refresh':
        'env -u AWS_PROFILE -u AWS_DEFAULT_PROFILE -u AWS_SESSION_TOKEN tsx e2e/support/standing.ts refresh',
      'e2e:run':
        'env -u AWS_PROFILE -u AWS_DEFAULT_PROFILE -u AWS_SESSION_TOKEN tsx e2e/support/standing.ts run',
      'e2e:serve': 'tsx e2e/support/serve.ts',
      'e2e:up':
        'env -u AWS_PROFILE -u AWS_DEFAULT_PROFILE -u AWS_SESSION_TOKEN tsx e2e/support/standing.ts up',
      'test:e2e': 'vitest run --config vitest.e2e.config.ts',
      'test:e2e:domains':
        'env -u AWS_PROFILE -u AWS_DEFAULT_PROFILE -u AWS_SESSION_TOKEN vitest run --config vitest.e2e.domains.config.ts',
      'test:e2e:full': 'vitest run --config vitest.e2e.full.config.ts',
      'test:e2e:smoke': 'vitest run --config vitest.e2e.smoke.config.ts',
      'test:smoke': 'vitest run --config vitest.smoke.config.ts',
    })
    expect(files['vitest.e2e.config.ts']).toContain("target: 'local'")
    expect(files['vitest.e2e.config.ts']).toContain(
      "localSetup: './vitest.e2e.local.ts'",
    )
    expect(files['vitest.smoke.config.ts']).toContain("suite: 'smoke'")
    expect(files['vitest.e2e.full.config.ts']).toContain("suite: 'full'")

    for (const config of [
      files['vitest.smoke.config.ts'],
      files['vitest.e2e.full.config.ts'],
    ]) {
      expect(config).toContain("target: 'stage'")
      expect(config).toContain("environmentFile: '../../.env'")
      expect(config).not.toContain('exclude:')
    }

    for (const config of [
      files['vitest.e2e.config.ts'],
      files['vitest.smoke.config.ts'],
      files['vitest.e2e.full.config.ts'],
    ]) {
      expect(config).toContain("contract: './src/contract/contract.ts'")
      expect(config).toContain("'e2e/**/*.e2e.test.ts'")
    }
  })

  it('writes its helpers to e2e/support, and the session ledger the authorization server calls to src/oauth', () => {
    expect(Object.keys(files).sort()).toEqual([
      'e2e/support/attach-setup.ts',
      'e2e/support/dead-letter-queues.ts',
      'e2e/support/e2e-domains.ts',
      'e2e/support/e2e-stage.ts',
      'e2e/support/local-api.ts',
      'e2e/support/local-target.ts',
      'e2e/support/serve.ts',
      'e2e/support/standing.ts',
      'src/contract/routes/oauth.ts',
      'src/oauth/session-ledger.test.ts',
      'src/oauth/session-ledger.ts',
      'src/oauth/session-sign-out.test.ts',
      'src/oauth/session-sign-out.ts',
      'vitest.e2e.config.ts',
      'vitest.e2e.domains.config.ts',
      'vitest.e2e.full.config.ts',
      'vitest.e2e.local.ts',
      'vitest.e2e.smoke.config.ts',
      'vitest.smoke.config.ts',
    ])
  })

  it('runs the backoffice on every target', () => {
    for (const file of Object.values(files)) {
      expect(file).not.toContain('LOCAL_TARGET_ONLY')
      expect(file).not.toContain('operatorProvisionerUrl')
    }
  })

  it('starts the app for the local target on the disposable database, then hands its address to the run', () => {
    const target = files['e2e/support/local-target.ts'] ?? ''

    expect(target.indexOf('await migrate(url)')).toBeLessThan(
      target.indexOf('startLocalApi(ports)'),
    )
    expect(target.indexOf('  syncDynamodbTables(environment)')).toBeLessThan(
      target.indexOf('startLocalApi(ports)'),
    )
    expect(
      generateApiE2eFiles({
        features: featuresOf({
          idempotency_store: 'redis',
        }),
        instance: 54_320,
        project: 'acme',
      })['e2e/support/local-target.ts'],
    ).not.toMatch(/dynamodb/iu)
    expect(target).toContain('processEnvironment.API_URL = local.apiUrl')
    expect(target).toContain("from './database.js'")
    expect(files['e2e/support/local-api.ts']).toContain(
      "import { contract } from '@/contract/contract.js'",
    )
    expect(files['e2e/support/local-api.ts']).not.toContain('createServer')
  })

  /** No in-memory transport: the local target publishes to Floci, as `pnpm dev` does. */
  it('takes the events through the local AWS, never pinning them in memory', () => {
    const target = files['e2e/support/local-target.ts'] ?? ''

    expect(target).not.toContain('IN_MEMORY_EVENTS')
    expect(target).not.toContain("EVENT_BUS_NAME: ''")
    expect(target).toContain(
      '  const environment = {\n    ...e2eEnvironment(),\n  }',
    )
    // The developer's stage is not the suite's: the target provisions its own.
    expect(target).toContain('provisionE2eStage(environment)')
    expect(target).toContain(
      "`pnpm infra:local` is the developer's stage and not needed",
    )
  })

  /** The workers' effects land in the E2E database: a stage of their own on Floci, never `local`. */
  it('provisions the workers’ e2e stage on the E2E database after the migration and before the seed', () => {
    const target = files['e2e/support/local-target.ts'] ?? ''
    const stage = files['e2e/support/e2e-stage.ts'] ?? ''

    expect(target.indexOf('await migrate(url)')).toBeLessThan(
      target.indexOf('provisionE2eStage(environment)'),
    )
    expect(target.indexOf('provisionE2eStage(environment)')).toBeLessThan(
      target.indexOf('seedInvocation(environment)'),
    )
    expect(stage).toContain("export const E2E_STAGE = 'e2e'")
    expect(stage).toContain("const PROJECT = 'acme'")
    expect(stage).toContain("'@acme/workers^...'")
    expect(stage).toContain('EVENT_BUS_NAME: busName(E2E_STAGE, PROJECT)')
    // The isolation `pnpm infra:local` runs under: never an account's credentials.
    expect(stage).toContain("AWS_CONFIG_FILE: '/dev/null'")
    expect(stage).toContain("'AWS_PROFILE'")
    // The env file over the root .env and docker.env: the E2E database, the stage.
    expect(stage).toContain('`DATABASE_URL=${functionsDatabaseUrl(database)}`')
    expect(stage).toContain('`STAGE=${E2E_STAGE}`')
    expect(stage).not.toContain('TRANSLATION_PROVIDER')
    expect(stage).toContain('await warmFunctions(isolated, deployed)')
    expect(stage).not.toMatch(/arn:aws:/u)
  })

  it("serves the same local target to the API's suite and, as a process, to a web app's", () => {
    expect(files['vitest.e2e.local.ts']).toContain(
      "import { startLocalTarget } from './e2e/support/local-target.js'",
    )

    const server = files['e2e/support/serve.ts'] ?? ''

    expect(server).toContain(
      "import { restartLocalApi, startLocalTarget } from './local-target.js'",
    )
    expect(server).toContain("'SIGTERM'")
    // The web suite's runner passes --port only: a flag of its own past it is an error.
    expect(server).not.toContain('provisioner')
    expect(server).toContain("    port: {\n      type: 'string',\n    },")
    // The browser calls the API from the sites it previews: CORS allows them.
    expect(files['e2e/support/local-api.ts']).toContain(
      'const SITE_VARIABLE = /^(?:AUTH_APP_URL|[A-Z][A-Z0-9_]*_ORIGIN)$/u',
    )
  })

  it('leaves an environment standing, on a port of its own, and runs the domains asked against it', () => {
    expect(files['e2e/support/standing.ts']).toContain(
      "processEnvironment.E2E_API_PORT ?? '54325'",
    )
    expect(files['e2e/support/serve.ts']).toContain(
      'previous ? restartLocalApi(ports, previous) : startLocalTarget(ports)',
    )
    expect(files['vitest.e2e.domains.config.ts']).toContain(
      "attachSetup: './e2e/support/attach-setup.ts'",
    )
  })

  it('runs every domain in waves, the workers’ handlers last, on the emulator only', () => {
    const domains = files['e2e/support/e2e-domains.ts'] ?? ''

    expect(domains).toContain("environment.FLOCI_PORT ?? '54321'")
    expect(domains).toContain("root: '../workers'")
    expect(domains).toContain('const waves = e2eWaves()')
  })

  it('delivers WhatsApp to the local inbox, only in a project that sends it', () => {
    const withWhatsApp = generateApiE2eFiles({
      features: featuresOf({
        phone_code: 'before',
      }),
      instance: 54_320,
      project: 'acme',
    })

    expect(withWhatsApp['e2e/support/e2e-stage.ts']).toContain(
      "'WHATSAPP_DELIVERY=local',",
    )
    expect(files['e2e/support/e2e-stage.ts']).not.toMatch(/whatsapp/iu)
  })

  it('leaves no placeholder of the templates behind', () => {
    for (const [path, content] of Object.entries(files)) {
      expect(content, path).not.toMatch(/__[A-Z][A-Z0-9_]+__/u)
    }
  })
})
