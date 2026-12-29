import { describe, expect, it } from 'vitest'

import {
  DEFAULT_FEATURES,
  type Features,
  featuresOf,
} from '../questions/features.js'
import { generateWorkspaceFiles } from './workspace.js'

const files = generateWorkspaceFiles({
  accessSecret: 'secret',
  apiName: 'api',
  authAppUrl: 'http://localhost:3100',
  devDependencies: {},
  features: DEFAULT_FEATURES,
  instance: 48213,
  origins: [],
  project: 'acme',
})

/**
 * The e2e suite writes to a database of its own. Both env files name it, and
 * it is never the development database.
 */
describe('the e2e database', () => {
  it.each([
    '.env',
    '.env.example',
  ])('is named in %s, apart from the development one', (file) => {
    const env = files[file] ?? ''

    expect(env).toContain(
      'E2E_DATABASE_URL=postgresql://acme:acme@localhost:48213/acme_e2e',
    )
    expect(env).toContain(
      'DATABASE_URL=postgresql://acme:acme@localhost:48213/acme\n',
    )
  })

  it('keeps a long project name inside the 63-byte identifier', () => {
    const long = generateWorkspaceFiles({
      accessSecret: 'secret',
      apiName: 'api',
      authAppUrl: 'http://localhost:3100',
      devDependencies: {},
      features: DEFAULT_FEATURES,
      instance: 48213,
      origins: [],
      project: 'a'.repeat(70),
    })

    const name = /^E2E_DATABASE_URL=.*\/(\w+)$/mu.exec(long['.env'] ?? '')?.[1]

    expect(name?.length).toBeLessThanOrEqual(63)
    expect(name).toMatch(/_e2e$/u)
  })
})

describe('the verbs of the operations', () => {
  it('declares the ones of the history and of a company, and none without them', () => {
    const verbsOf = (features: Features) =>
      JSON.parse(
        generateWorkspaceFiles({
          accessSecret: 'secret',
          apiName: 'api',
          authAppUrl: 'http://localhost:3100',
          devDependencies: {},
          features,
          instance: 48213,
          origins: [],
          project: 'acme',
        })['package.json'] ?? '{}',
      ).turystack.lifecycleVerbs

    expect(verbsOf(DEFAULT_FEATURES)).toEqual([
      'Record',
      'Reinstate',
      'Suspend',
    ])
    expect(
      verbsOf(
        featuresOf({
          audit: 'no',
          tenancy: 'users',
        }),
      ),
    ).toBeUndefined()
  })
})

describe('the board', () => {
  it('is born empty at the root, in the format the gates read', () => {
    expect(JSON.parse(files['.board/board.json'] ?? '{}')).toEqual({
      project: 'acme',
      schema: 'turystack.board/3',
    })
    expect(
      Object.keys(files).filter((file) => file.startsWith('.board/')),
    ).toEqual([
      '.board/board.json',
    ])
    expect(files['README.md']).not.toContain('public/board/tasks.json')
  })
})

describe('the local Postgres', () => {
  it('runs without jit, as the one of a stage on a host', () => {
    expect(files['docker-compose.yml']).toContain(
      "    command: ['postgres', '-c', 'jit=off']",
    )
  })
})

/**
 * The mock answers at the API's portless name so no frontend changes a
 * variable, which is why the two can never run together: each command excludes
 * the other, by path.
 */
describe('dev and design', () => {
  const { scripts } = JSON.parse(files['package.json'] ?? '{}') as {
    scripts: Record<string, string>
  }

  it('runs the real API without the mock', () => {
    expect(scripts.dev).toBe('pnpm -r --parallel --if-present run dev')
  })

  /** The API's `design` serves the mock under its name, in place of its `dev`. */
  it('runs the mock without the real API', () => {
    expect(scripts.design).toBe(
      "pnpm --filter ./apps/api run design & pnpm -r --parallel --if-present --filter '!./apps/api' run dev",
    )
  })

  /** A screen that disagrees with the contract has to stop compiling. */
  it('regenerates the SDK, the events document and the blueprint references before it compiles or typechecks', () => {
    expect(scripts['api:generate']).toBe(
      'pnpm --filter ./apps/api run openapi && pnpm -r --if-present run sdk:generate && pnpm --filter ./packages/events run document && pnpm --filter ./blueprint run docs:sync --from ../apps/api/openapi',
    )
    expect(scripts.build).toMatch(/^pnpm api:generate && tsc -b/u)
    expect(scripts.typecheck).toMatch(/^pnpm api:generate && tsc -b/u)
  })

  /**
   * `tsc -b` re-emits the file that changed with its `@/` imports as written,
   * and the API imports that `dist`: edit the contract, run the typecheck, and
   * the API stopped at ERR_MODULE_NOT_FOUND until the next build.
   */
  it('leaves dist importable after a typecheck', () => {
    expect(scripts.typecheck).toBe(
      'pnpm api:generate && tsc -b && pnpm -r --if-present run alias && pnpm -r --if-present run typecheck',
    )
  })

  /** Flags after the root script reach `nestjs-events dev`, which checks the stage. */
  it('runs the workers through sst dev from the root, apart from pnpm dev', () => {
    expect(scripts['workers:dev']).toBe(
      'pnpm --filter ./apps/workers run workers:dev',
    )
    expect(scripts.dev).not.toContain('workers')
    expect(files['README.md']).toContain(
      '| `pnpm workers:dev --stage <yours>` |',
    )
    expect(files['README.md']).toContain('EVENT_BUS_NAME=<yours>-acme-bus')
  })

  it('documents pnpm design', () => {
    expect(files['README.md']).toContain('pnpm design')
    expect(files['README.md']).toContain('| `pnpm design` |')
  })

  /** The IAM pages ship written; only the product's own pages wait for the bootstrap. */
  it('says which docs pages ship ready, and which the bootstrap writes', () => {
    expect(files['README.md']).toContain('They carry no\nmarker')
    expect(files['README.md']).not.toMatch(/coupon|example pages/u)
  })
})

/**
 * A user-level `registry=` pointing at a lagging mirror failed the install;
 * the project pins the public registry for itself.
 */
describe('the registry', () => {
  it('installs from the public npm registry', () => {
    expect(files['.npmrc']).toBe('registry=https://registry.npmjs.org/\n')
  })
})

describe('the solution', () => {
  it("builds every package, and no contract package: the contract is the API's and the domains'", () => {
    expect(files['tsconfig.json']).toContain(
      './domains/iam/tsconfig.build.json',
    )
    expect(files['tsconfig.json']).not.toContain('packages/contract')
  })
})

describe('the deploy stage', () => {
  it.each([
    '.env',
    '.env.example',
  ])(
    'is dev in %s — one of dev, stg, prd; the pipeline sets the deployed ones',
    (file) => {
      expect(files[file]).toMatch(/^STAGE=dev$/mu)
    },
  )
})

/**
 * Two repositories with the same name must not share a container, a volume or
 * a port: the instance number is the compose project suffix and the host port.
 */
describe('the instance number', () => {
  it('names the compose project and maps the database to its port', () => {
    const compose = files['docker-compose.yml'] ?? ''

    expect(compose).toMatch(/^name: acme-48213$/mu)
    // Compose's own interpolation, not a template string
    expect(compose).toContain(`'127.0.0.1:$${'{'}DATABASE_PORT:-48213}:5432'`)
    expect(compose).not.toContain('5432:5432')
  })

  it.each([
    '.env',
    '.env.example',
  ])('gives %s the same port', (file) => {
    const env = files[file] ?? ''

    expect(env).toContain('DATABASE_PORT=48213')
    expect(env).not.toMatch(/localhost:5432/u)
  })
})

/**
 * The README lists the Pull Request jobs in the order `@turystack/pipeline`
 * renders them (pipeline/src/__snapshots__/pull-request.yml).
 */
describe('the README', () => {
  it('names every Pull Request job, in order', () => {
    const readme = (files['README.md'] ?? '').replace(/\s+/gu, ' ')

    expect(readme).toContain(
      'Setup · Affected Projects · Package Build · Static Checks · Pattern Gates · Unit Tests · E2E Tests · App Build · Infra Preview · Pull Request Result',
    )
  })

  it('says DynamoDB is an addon', () => {
    expect(files['README.md']).toContain('`turystack add dynamodb`')
  })
})

describe('DynamoDB', () => {
  it('is not in what create writes', () => {
    expect(files['docker-compose.yml']).not.toMatch(
      /^ {2}dynamodb:|dynamodb-local/mu,
    )
    expect(files['.env']).not.toMatch(/DYNAMODB_/u)
    expect(files['.env.example']).not.toMatch(/DYNAMODB_/u)
  })

  it('leaves the marker add dynamodb writes above, inside services', () => {
    const compose = files['docker-compose.yml'] ?? ''

    expect(compose.indexOf('  # turystack:compose-services')).toBeGreaterThan(
      compose.indexOf('services:'),
    )
    expect(compose.indexOf('  # turystack:compose-services')).toBeLessThan(
      compose.indexOf('\nvolumes:'),
    )
  })
})

/** Floci, the local AWS `pnpm infra:local` provisions the workers on — no Valkey: `add redis` writes it. */
describe('the local AWS', () => {
  const compose = files['docker-compose.yml'] ?? ''

  it('runs Floci beside Postgres, every port on 127.0.0.1, above the marker, and no Redis', () => {
    const marker = compose.indexOf('  # turystack:compose-services')

    expect(compose.indexOf('\n  floci:\n')).toBeGreaterThan(
      compose.indexOf('\n  postgres:\n'),
    )
    expect(compose.indexOf('\n  floci:\n')).toBeLessThan(marker)
    expect(compose).toContain(`'127.0.0.1:$${'{'}FLOCI_PORT:-48214}:4566'`)
    expect(compose).not.toMatch(/valkey|redis|6379/iu)
    expect(files['.env'] ?? '').not.toMatch(/REDIS|VALKEY/u)
    expect(files['.env.example'] ?? '').not.toMatch(/REDIS|VALKEY/u)
    expect(compose).not.toMatch(/^ {6}- '\$\{/mu)
    expect(compose).toContain(
      'FLOCI_SERVICES_LAMBDA_DOCKER_NETWORK: acme-48213_default',
    )
  })

  it('declares the ready hook at the top level, after services, and keeps every state in a volume', () => {
    const configs = compose.indexOf('\nconfigs:\n')

    expect(configs).toBeGreaterThan(
      compose.indexOf('  # turystack:compose-services'),
    )
    expect(configs).toBeLessThan(compose.indexOf('\nvolumes:\n'))
    expect(compose).toContain(
      'aws sesv2 create-email-identity --email-identity no-reply@acme.local',
    )
    // The photos: a bucket the sites post to, read by its address in that folder alone.
    expect(compose).toContain('aws s3api create-bucket --bucket acme-storage')
    expect(compose).toContain('aws s3api put-bucket-cors --bucket acme-storage')
    expect(compose).toContain('arn:aws:s3:::acme-storage/users/*/user-avatar/*')
    expect(compose).toMatch(
      /\nvolumes:\n {2}postgres_data:\n {2}floci_data:\n$/u,
    )
  })

  it('runs infra:local from the root, after the workers dependencies build', () => {
    const { scripts } = JSON.parse(files['package.json'] ?? '{}') as {
      scripts: Record<string, string>
    }

    expect(scripts['infra:local']).toBe(
      "pnpm --filter '@acme/workers^...' run build && pnpm --filter ./apps/workers run infra:local",
    )
  })

  it.each([
    '.env',
    '.env.example',
  ])(
    'sets the events on Floci in %s — a running app has no in-memory bus',
    (file) => {
      const env = files[file] ?? ''

      expect(env).toMatch(/^EVENT_BUS_NAME=local-acme-bus$/mu)
      expect(env).toMatch(/^AWS_ENDPOINT_URL=http:\/\/127\.0\.0\.1:48214$/mu)
      expect(env).not.toContain('# EVENT_BUS_NAME=')
    },
  )
})

describe('the Node', () => {
  it('is the one create and add check for', () => {
    const { engines } = JSON.parse(files['package.json'] ?? '{}') as {
      engines: Record<string, string>
    }

    expect(engines.node).toBe('>=24')
    expect(files['.nvmrc']).toBe('24\n')
  })
})

/**
 * Roadmap 31, item 24: everything runs from the root, with no `cd apps/*` —
 * the suites of every app one at a time, and a shortcut into each app in the
 * shape of `api:generate`.
 */
describe('the root runs every app', () => {
  const { scripts } = JSON.parse(
    generateWorkspaceFiles({
      accessSecret: 'secret',
      apiName: 'api',
      authAppUrl: 'http://localhost:3100',
      devDependencies: {},
      features: DEFAULT_FEATURES,
      instance: 48213,
      origins: [
        {
          name: 'console',
          url: 'http://console.acme.localhost:1356',
        },
        {
          name: 'backoffice',
          url: 'http://backoffice.acme.localhost:1356',
        },
      ],
      project: 'acme',
    })['package.json'] ?? '{}',
  ) as {
    scripts: Record<string, string>
  }

  it.each([
    'test:e2e',
    'test:smoke',
    'test:e2e:full',
    'test:e2e:smoke',
  ])('runs %s in every app that has it, one app at a time', (script) => {
    expect(scripts[script]).toBe(
      `pnpm -r --workspace-concurrency=1 --if-present run ${script}`,
    )
  })

  it('reaches the API’s E2E from the root', () => {
    expect(scripts['api:e2e']).toBe('pnpm --filter ./apps/api run test:e2e')
  })

  it.each([
    'auth',
    'console',
    'backoffice',
  ])('reaches the %s app’s dev, E2E and Playwright UI from the root', (app) => {
    expect(scripts[`${app}:dev`]).toBe(`pnpm --filter ./apps/${app} run dev`)
    expect(scripts[`${app}:e2e`]).toBe(
      `pnpm --filter ./apps/${app} run test:e2e`,
    )
    expect(scripts[`${app}:e2e:ui`]).toBe(
      `pnpm --filter ./apps/${app} run test:e2e:ui`,
    )
  })
})

/** `turystack-proof run --part` looks for `<script>:<side>` and runs the whole script without it. */
describe('the scripts of one side', () => {
  const { scripts } = JSON.parse(files['package.json'] ?? '{}') as {
    scripts: Record<string, string>
  }

  it.each([
    'check',
    'typecheck',
    'test',
  ])('has %s for the server and for the screens', (script) => {
    expect(scripts[`${script}:backend`]).toBeDefined()
    expect(scripts[`${script}:frontend`]).toBeDefined()
  })

  it('names the server’s projects, and takes them out of the screens’ side', () => {
    expect(scripts['check:backend']).toBe(
      "pnpm --filter './apps/api' --filter './apps/workers' --filter './domains/*' --filter './packages/database' --filter './packages/events' --no-bail exec biome check .",
    )
    expect(scripts['check:frontend']).toBe(
      "pnpm --filter './apps/*' --filter '!./apps/api' --filter '!./apps/workers' --filter './packages/*' --filter '!./packages/database' --filter '!./packages/events' --no-bail exec biome check .",
    )
  })

  it('writes only its own tree: the OpenAPI on one side, the SDK on the other', () => {
    expect(scripts['typecheck:backend']).toContain('run openapi')
    expect(scripts['typecheck:backend']).not.toMatch(
      /api:generate|sdk:generate/u,
    )
    expect(scripts['typecheck:frontend']).toContain('run sdk:generate')
    expect(scripts['typecheck:frontend']).not.toMatch(/openapi|tsc -b/u)
  })

  it('runs the E2E of the screens one app at a time, without the API’s', () => {
    expect(scripts['test:e2e:e2e']).toBe(
      "pnpm --filter './apps/*' --filter '!./apps/api' --filter '!./apps/workers' --workspace-concurrency=1 --if-present run test:e2e",
    )
  })
})

describe('social sign-in', () => {
  const keysOf = (features: Features) => {
    const written = generateWorkspaceFiles({
      accessSecret: 'secret',
      apiName: 'api',
      authAppUrl: 'http://localhost:3100',
      devDependencies: {},
      features,
      instance: 48213,
      origins: [],
      project: 'acme',
    })

    return [
      '.env',
      '.env.example',
    ].map((file) =>
      [
        ...(written[file] ?? '').matchAll(
          /^# ((?:APPLE|FACEBOOK|GOOGLE|MICROSOFT)_\w+)=REPLACE/gmu,
        ),
      ].map((match) => match[1]),
    )
  }

  it('lists the keys of the providers chosen, commented, in both env files', () => {
    const everyKey = [
      'APPLE_CLIENT_ID',
      'FACEBOOK_APP_ID',
      'FACEBOOK_APP_SECRET',
      'GOOGLE_CLIENT_ID',
      'MICROSOFT_CLIENT_ID',
      'MICROSOFT_TENANT_ID',
    ]

    expect(
      keysOf(
        featuresOf({
          sign_in: [
            'google',
            'apple',
            'facebook',
            'microsoft',
          ],
        }),
      ).map((keys) => keys.sort()),
    ).toEqual([
      everyKey,
      everyKey,
    ])
    expect(keysOf(DEFAULT_FEATURES)).toEqual([
      [
        'GOOGLE_CLIENT_ID',
      ],
      [
        'GOOGLE_CLIENT_ID',
      ],
    ])
    expect(
      keysOf(
        featuresOf({
          sign_in: [
            'password',
          ],
        }),
      ),
    ).toEqual([
      [],
      [],
    ])
  })
})

describe('the Redis of the idempotency keys', () => {
  const withRedis = generateWorkspaceFiles({
    accessSecret: 'secret',
    apiName: 'api',
    authAppUrl: 'http://localhost:3100',
    devDependencies: {},
    features: featuresOf({
      idempotency_store: 'redis',
    }),
    instance: 48213,
    origins: [],
    project: 'acme',
  })

  it('runs Valkey with its address in both env files, and migrates Postgres alone', () => {
    const { scripts } = JSON.parse(withRedis['package.json'] ?? '')

    const compose = withRedis['docker-compose.yml'] ?? ''

    expect(compose).toContain('  valkey:\n')
    expect(compose).toMatch(/^ {2}valkey_data:$/mu)
    expect(scripts['database:migrate']).toBe('pnpm database:migrate:postgres')
    expect(scripts['database:migrate:dynamodb']).toBeUndefined()
    expect(withRedis['README.md']).not.toContain('dynamodb.config.ts')

    for (const file of [
      '.env',
      '.env.example',
    ]) {
      expect(withRedis[file]).toMatch(/^REDIS_URL=redis:\/\/.*:48216$/mu)
    }
  })

  it('leaves nothing behind without it, and migrates DynamoDB after Postgres', () => {
    const { scripts } = JSON.parse(files['package.json'] ?? '')

    expect(scripts).toMatchObject({
      'database:migrate':
        'pnpm database:migrate:postgres && pnpm database:migrate:dynamodb',
      'database:migrate:dynamodb':
        'pnpm --filter ./packages/database database:migrate:dynamodb',
      'database:migrate:postgres':
        'pnpm --filter ./packages/database database:migrate:postgres',
    })
    expect(files['docker-compose.yml']).not.toContain('aws dynamodb')

    for (const file of [
      '.env',
      '.env.example',
      'README.md',
      'docker-compose.yml',
    ]) {
      expect(files[file]).not.toMatch(/valkey|REDIS_URL/iu)
    }
  })
})
