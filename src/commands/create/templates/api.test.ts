import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { ENV } from '@turystack/nestjs-config/env'

import { apiModulesOf } from '../../../testing/api-modules.js'
import { featuresOf } from '../questions/features.js'
import {
  generateApiFiles,
  generateAudienceApiFiles,
  scenarioTag,
  signUpLocale,
} from './api.js'
import { generateContractFiles } from './contract.js'
import { iamDomainSources } from './iam/sources.js'

// The fullest shape: every table, route and permission the model has.
const WORKSPACES = featuresOf({
  invite_scope: 'workspaces',
  sign_in: [
    'password',
    'google',
    'apple',
    'facebook',
    'microsoft',
    'email_code',
  ],
  tenancy: 'workspaces',
})

const files = generateAudienceApiFiles('console', '@acme', WORKSPACES)
const controller =
  files['src/controllers/console/iam/profile/profile.controller.ts'] ?? ''
const signOut =
  files['src/controllers/console/iam/session/session.controller.ts'] ?? ''

const app = generateApiFiles({
  audiences: [
    'console',
    'backoffice',
  ],
  baseLocale: 'en',
  dependencies: {},
  devDependencies: {},
  features: WORKSPACES,
  instance: 54_321,
  locales: [
    'en',
  ],
  name: 'api',
  project: 'acme',
  scope: '@acme',
})
const account =
  app['src/controllers/auth/iam/account/account.controller.ts'] ?? ''
const session =
  app['src/controllers/auth/iam/session/session.controller.ts'] ?? ''

// Owner, 2026-12-02: the sessions scroll without end, so the API serves them a page at a time.
describe('the person’s sessions, a page at a time', () => {
  it('hands the list’s query to the use-case, which pages it with findPage', () => {
    const listSessions =
      iamDomainSources('@acme', WORKSPACES)[
        'src/use-cases/session/list-sessions/list-sessions.use-case.ts'
      ] ?? ''

    expect(listSessions).toContain('this.sessionRepository.findPage({')
    expect(listSessions).toContain('pagination: input.query.pagination,')
    expect(listSessions).not.toContain('findMany')

    for (const audience of [
      'console',
      'backoffice',
    ]) {
      const sessionController =
        app[`src/controllers/${audience}/iam/session/session.controller.ts`] ??
        ''

      expect(sessionController, audience).toContain(
        'const listSessionsRequest = createRequestSchema({\n  query: sessionListQuery,\n})',
      )
      expect(sessionController, audience).toContain(
        '    @Request(listSessionsRequest)\n    request: RequestInput<typeof listSessionsRequest>,',
      )
      expect(sessionController, audience).toContain(
        '      query: request.query,\n',
      )
    }
  })
})

describe('who may call each route (CTL-4)', () => {
  /**
   * The auth surface is public on purpose: it is where a person without a
   * session gets one. \`@Public()\` says so, so a route that forgot its guard
   * is told apart from one that never needed it.
   */
  it.each([
    [
      'account',
      account,
      1,
    ],
    [
      'session',
      session,
      4,
    ],
  ] as const)('declares every %s route public', (_name, source, count) => {
    const routes = source.match(/@Route\(/gu) ?? []

    expect(routes).toHaveLength(count)
    expect(source.match(/@Public\(\)\n {2}@Route\(/gu)).toHaveLength(
      routes.length,
    )
    expect(source).toContain(
      "import { Public } from '@turystack/nestjs-access'",
    )
  })

  /**
   * CTL-7 exempts a public POST only on the controller that injects and reads
   * the OAuth authorization server; each auth controller completes the
   * authorization itself, so each holds it.
   */
  it('injects the authorization server each auth controller reads', () => {
    for (const source of [
      account,
      session,
    ]) {
      expect(source).toContain(
        "import { OAuthService } from '@turystack/nestjs-oauth'",
      )
      expect(source).toContain(
        'await this.oauthService.readTransaction(body.transaction_id)',
      )
      // Step 2 of signing in decides the scope, then completes (IAM-7).
      expect(source).toContain('await this.completeSignInOrchestrator.execute(')
    }
  })

  it('guards the profile with the surface permission from the published catalogue', () => {
    expect(controller).toContain('@ACL(PERMISSION.console.profile.read)')
    expect(controller).toContain('@ACL(PERMISSION.console.profile.update)')
    expect(controller).not.toContain('@Auth()')
    expect(controller).not.toMatch(/@ACL\('/u)
  })

  /**
   * The refresh cookie is the credential sign-out revokes, so holding it is
   * the entitlement. Under \`@Auth()\` a sign-out after the access token
   * expired would answer 401 and leave the refresh token working.
   */
  it('declares sign-out public, so an expired access token cannot block it', () => {
    expect(signOut.match(/@Route\(/gu)).toHaveLength(1)
    expect(signOut).toContain('@Public()\n  @Route(')
    expect(signOut).not.toContain('@Auth()')
  })

  /**
   * CTL-7's auth-surface exemption is for a controller that injects the
   * authorization server. Sign-out injects only \`SessionSignOut\`, so
   * \`gate:route-shape\` checks its path as the custom method it is.
   */
  it('signs out through the session sign-out, not the authorization server', () => {
    expect(signOut).toContain('SessionSignOut,')
    expect(signOut).toContain(
      'await this.sessionSignOut.execute(request, response, AUDIENCE_ACCESS.console.clients)',
    )
    expect(signOut).not.toMatch(/\bOAuthService\b/u)
  })

  it('indexes the catalogue by a name that is not an identifier', () => {
    expect(
      generateAudienceApiFiles('partner-portal', '@acme', WORKSPACES)[
        'src/controllers/partner-portal/iam/profile/profile.controller.ts'
      ],
    ).toContain("@ACL(PERMISSION['partner-portal'].profile.read)")
  })
})

/**
 * The audience is the prefix — the OpenAPI document; the tag is the resource
 * the controller serves, singular. A tag that repeats the audience groups
 * every route of a document under one heading that says nothing.
 */
describe('one controller per resource (CTL-2)', () => {
  const module = apiModulesOf(app)

  it.each([
    [
      account,
      'auth',
      'User',
      'AccountController',
    ],
    [
      session,
      'auth',
      'Session',
      'SessionController',
    ],
    [
      app['src/controllers/console/iam/profile/profile.controller.ts'] ?? '',
      'console',
      'Profile',
      'ProfileConsoleController',
    ],
    [
      app['src/controllers/backoffice/iam/profile/profile.controller.ts'] ?? '',
      'backoffice',
      'Profile',
      'ProfileBackofficeController',
    ],
    [
      app['src/controllers/console/iam/session/session.controller.ts'] ?? '',
      'console',
      'Session',
      'SessionConsoleController',
    ],
    [
      app['src/controllers/backoffice/iam/session/session.controller.ts'] ?? '',
      'backoffice',
      'Session',
      'SessionBackofficeController',
    ],
  ])('serves %#: prefix %s, tag %s, class %s', (source, prefix, tag, name) => {
    expect(source).toContain(
      `@Controller({\n  prefix: '${prefix}',\n  tag: '${tag}',\n})\nexport class ${name} {`,
    )
    expect(module).toContain(`    ${name},\n`)
  })

  it('files every controller under its audience and its domain', () => {
    expect(module).toContain(
      "import { AccountController } from '@/controllers/auth/iam/account/account.controller.js'",
    )
    expect(module).toContain(
      "import { SessionController } from '@/controllers/auth/iam/session/session.controller.js'",
    )
    expect(module).toContain(
      "import { ProfileConsoleController } from '@/controllers/console/iam/profile/profile.controller.js'",
    )
    expect(module).toContain(
      "import { SessionConsoleController } from '@/controllers/console/iam/session/session.controller.js'",
    )
    expect(module).toContain(
      "import { SessionBackofficeController } from '@/controllers/backoffice/iam/session/session.controller.js'",
    )
    expect(
      Object.keys(app).filter((file) =>
        /^src\/controllers\/[^/]+\/[^/]+\.ts$/u.test(file),
      ),
    ).toEqual([])
  })

  it('splits sign-up from signing in, and leaves the exchange to the library', () => {
    expect(account).toContain("path: 'sign-up',")
    expect(account).not.toContain("path: 'sign-in',")
    for (const path of [
      'sign-in',
      'code',
      'sign-in-with-code',
      'social',
    ]) {
      expect(session).toContain(`path: '${path}',`)
    }
    for (const path of [
      'authorize',
      'transaction',
      'token',
      'refresh',
      'sign-out',
    ]) {
      expect(`${account}${session}`).not.toContain(`path: '${path}',`)
    }
  })

  /**
   * The auth audience only signs people in. Signing out is a custom method
   * on each signed-in audience's session — \`POST /console/session:sign-out\`.
   * The whole \`session::sign-out\` is the route's path: a controller
   * \`path: 'session'\` is joined with a slash and serves \`session/:sign-out\`.
   */
  it("signs out on each signed-in audience, never on auth's", () => {
    expect(session).not.toContain('sign-out')
    expect(signOut).toContain("path: 'session::sign-out',")
    expect(signOut).toContain("method: 'POST',")
    expect(signOut).not.toMatch(/@Controller\(\{[^}]*path:/u)
    expect(signOut).toContain('204: {')
    expect(app['README.md']).toContain('`POST session:sign-out`')
    expect(app['README.md']).not.toContain('`sign-out` |')
  })
})

describe('the e2e tier (TST-7, TST-18)', () => {
  /** A controller is proved through the real request alone: no unit spec mocks its wiring. */
  it('writes an e2e spec per controller under e2e/, mirroring controllers/, and no unit spec', () => {
    const controllers = Object.keys(app).filter((file) =>
      file.endsWith('.controller.ts'),
    )

    expect(controllers.sort()).toEqual([
      'src/controllers/auth/iam/account/account.controller.ts',
      'src/controllers/auth/iam/invitation/invitation.controller.ts',
      'src/controllers/auth/iam/organization/organization.controller.ts',
      'src/controllers/auth/iam/password/password.controller.ts',
      'src/controllers/auth/iam/session/session.controller.ts',
      'src/controllers/backoffice/audit/audit-event/audit-event.controller.ts',
      'src/controllers/backoffice/iam/account/account.controller.ts',
      'src/controllers/backoffice/iam/invitation/invitation.controller.ts',
      'src/controllers/backoffice/iam/member/member.controller.ts',
      'src/controllers/backoffice/iam/organization/organization.controller.ts',
      'src/controllers/backoffice/iam/password/password.controller.ts',
      'src/controllers/backoffice/iam/permission/permission.controller.ts',
      'src/controllers/backoffice/iam/profile/profile.controller.ts',
      'src/controllers/backoffice/iam/role/role.controller.ts',
      'src/controllers/backoffice/iam/session/session.controller.ts',
      'src/controllers/backoffice/iam/user-social-identity/user-social-identity.controller.ts',
      'src/controllers/backoffice/iam/user/user.controller.ts',
      'src/controllers/backoffice/iam/verification/verification.controller.ts',
      'src/controllers/console/audit/audit-event/audit-event.controller.ts',
      'src/controllers/console/iam/account/account.controller.ts',
      'src/controllers/console/iam/invitation/invitation.controller.ts',
      'src/controllers/console/iam/member/member.controller.ts',
      'src/controllers/console/iam/organization/organization.controller.ts',
      'src/controllers/console/iam/password/password.controller.ts',
      'src/controllers/console/iam/permission/permission.controller.ts',
      'src/controllers/console/iam/profile/profile.controller.ts',
      'src/controllers/console/iam/role/role.controller.ts',
      'src/controllers/console/iam/session/session.controller.ts',
      'src/controllers/console/iam/user-social-identity/user-social-identity.controller.ts',
      'src/controllers/console/iam/verification/verification.controller.ts',
      'src/controllers/console/iam/workspace/workspace.controller.ts',
    ])

    for (const file of controllers) {
      const [, audience, domain, resource] =
        /^src\/controllers\/([^/]+)\/([^/]+)\/([^/]+)\//u.exec(file) ?? []

      expect(app[file.replace(/\.ts$/u, '.test.ts')]).toBeUndefined()
      expect(
        app[`e2e/${audience}/${domain}/${resource}.e2e.test.ts`],
        file,
      ).toBeDefined()
    }

    expect(
      Object.keys(app).filter((file) =>
        /^src\/.*\.e2e\.test\.ts$|^src\/e2e\//u.test(file),
      ),
    ).toEqual([])
    expect(app['e2e/test/test-audience.e2e.test.ts']).toBeDefined()
  })

  it('holds a controller folder to the controller and its route contract', () => {
    const inControllers = Object.keys(app).filter((file) =>
      file.startsWith('src/controllers/'),
    )

    for (const file of inControllers) {
      expect(file).toMatch(/\.controller(?:\.contract)?\.ts$/u)
    }
  })

  /**
   * A rule is asserted in its domain, so an E2E file proves the wiring alone:
   * the life of its resource, and no refusal of access.
   */
  it('keeps each controller to a few tests, with no refusal of access and nothing mocked', () => {
    for (const [path, source] of Object.entries(app)) {
      if (!/^e2e\/[^/]+\/iam\/.*\.e2e\.test\.ts$/u.test(path)) {
        continue
      }

      const tests = source.match(/^ *(?:it|smoke)(?:\.runIf\(.*\))?\(/gmu) ?? []

      expect(tests.length, path).toBeGreaterThanOrEqual(1)
      expect(tests.length, path).toBeLessThanOrEqual(4)
      expect(source, path).not.toContain('access.forbidden')
      expect(source, path).not.toContain('access.unauthorized')
      expect(source, path).not.toMatch(/vi\.(?:mock|fn)|mockResolvedValue/u)
    }
  })

  it('answers another organization’s resource as not found, in one test of each', () => {
    for (const resource of [
      'invitation',
      'member',
      'organization',
      'role',
      'workspace',
    ]) {
      expect(app[`e2e/console/iam/${resource}.e2e.test.ts`], resource).toMatch(
        /it\(["'].*(?:another organization's|the session does not act for) .*in every operation/u,
      )
    }
  })

  it('sweeps the access of each audience in one file, over every operation of its document', () => {
    const sweep = app['e2e/support/access.ts'] ?? ''

    expect(app['e2e/auth/access.e2e.test.ts']).toContain("wrongAccess('auth')")
    expect(app['e2e/backoffice/access.e2e.test.ts']).toContain(
      `    const callers = {
      other_app: await signUp(),
      without_keys: await operatorWithoutKeys(),
    }

    await expect(wrongAccess('backoffice', callers)).resolves.toEqual([])`,
    )
    expect(app['e2e/console/access.e2e.test.ts']).toContain(
      `      other_app: await operator(),
      without_keys: await withoutKeys(),`,
    )
    expect(sweep).toMatch(/\/openapi\/\$\{audience\}\.json/u)
    // A route that declares no access is held to the most closed.
    expect(sweep).toContain("access: operation['x-access'] ?? 'permission',")
  })

  it('sweeps the access of the customers with a project of people alone', () => {
    const people = generateApiFiles({
      audiences: [
        'customer',
        'backoffice',
      ],
      baseLocale: 'en',
      dependencies: {},
      devDependencies: {},
      features: featuresOf({
        tenancy: 'users',
      }),
      instance: 54_321,
      locales: [
        'en',
      ],
      name: 'api',
      project: 'acme',
      scope: '@acme',
    })

    expect(people['e2e/customer/access.e2e.test.ts']).toContain(
      "wrongAccess('customer', callers)",
    )
    expect(people['e2e/support/harness.ts']).toContain(
      'export async function withoutKeys(): Promise<Session>',
    )
    expect(people['e2e/customer/iam/profile.e2e.test.ts']).toContain(
      'const customer = await customerOf(tenant)',
    )
  })

  it('runs the sweeps in the suite split by domain, beside IAM', () => {
    expect(app['e2e/support/e2e-domains.ts']).toContain(
      "'e2e/*/access.e2e.test.ts',",
    )
  })

  /** The files of a worker share its modules (`isolate: false`). */
  it('keeps nothing of a run in a module of the support', () => {
    for (const [path, source] of Object.entries(app)) {
      if (path.startsWith('e2e/support/')) {
        expect(source, path).not.toMatch(/^(?:export )?(?:let|var) /mu)
        expect(source, path).not.toMatch(
          /^(?:export )?const \w+(?::[^=]+)? = (?:await |new Map)/mu,
        )
      }
    }
  })

  it('starts the app through Server.create for the local target, and speaks to it over HTTP only', () => {
    const harness = app['e2e/support/harness.ts'] ?? ''

    expect(app['e2e/support/local-api.ts']).toContain('Server.create(AppModule')
    expect(app['vitest.e2e.config.ts']).toContain(
      "localSetup: './vitest.e2e.local.ts'",
    )
    expect(harness).toContain("'/api/v1/auth/token'")
    expect(harness).not.toMatch(/AppModule|getRepositoryToken|supertest/u)

    for (const [path, source] of Object.entries(app)) {
      if (path.endsWith('.e2e.test.ts')) {
        expect(source, path).not.toMatch(
          /AppModule|getRepositoryToken|DatabaseService|supertest|app\.get\(/u,
        )
      }
    }
  })

  it('keeps the e2e suite out of the unit run and the build, and typechecks it', () => {
    expect(app['vitest.config.ts']).toContain("'src/**/*.test.ts',")
    // The scope of the coverage is the business scope's, read by the preset.
    expect(app['vitest.config.ts']).not.toContain('coverage')
    expect(app['vitest.config.ts']).not.toContain('exclude')

    const build = JSON.parse(app['tsconfig.build.json'] ?? '{}') as {
      compilerOptions: Record<string, unknown>
      include: string[]
    }
    const typecheck = JSON.parse(app['tsconfig.json'] ?? '{}') as {
      compilerOptions: Record<string, unknown>
      include: string[]
    }

    expect(build.include).toEqual([
      'src/**/*.ts',
    ])
    expect(build.compilerOptions.rootDir).toBe('./src')
    expect(typecheck.include).toEqual([
      'src/**/*.ts',
      'e2e/**/*.ts',
    ])
  })
})

describe('the shared setup (TST-3)', () => {
  it('declares it once, for the unit config: an E2E worker boots no app', () => {
    expect(app['vitest.setup.ts']).toContain("import 'reflect-metadata'")
    expect(app['vitest.config.ts']).toContain("'./vitest.setup.ts',")
    expect(app['vitest.e2e.config.ts']).not.toContain('vitest.setup.ts')
    expect(app['e2e/support/local-api.ts']).toContain(
      "import 'reflect-metadata'",
    )
  })
})

/**
 * Only the edges have a schema: a controller imports what it validates and
 * answers with from the route contract beside it, and declares none (CTL-11,
 * CTL-12).
 */
describe('the schemas of a route', () => {
  it.each([
    [
      'account',
      account,
      'signUpBody',
    ],
    [
      'session',
      session,
      'socialBody',
    ],
    [
      'profile',
      controller,
      'profileResponse',
    ],
    [
      'sign-out',
      signOut,
      'emptyBody',
    ],
  ])(
    '%s imports them from the route contract beside it',
    (_name, source, schema) => {
      expect(source).toMatch(
        new RegExp(
          `\\b${schema}\\b[^;]*from '\\./[a-z-]+\\.controller\\.contract\\.js'`,
          'u',
        ),
      )
      expect(source).not.toMatch(/@acme\/contract/u)
      // Not even a type: what it validates and answers with is the contract's.
      expect(source).not.toContain("from 'zod'")
      expect(source).not.toContain('z.object(')
    },
  )

  it('takes the time zone from nowhere but the contract', () => {
    for (const source of [
      account,
      session,
      controller,
    ]) {
      expect(source).not.toContain('userTimeZoneSchema')
    }
  })
})

describe('the API is held to its contract where it runs', () => {
  /** The suite's setup compares the published OpenAPI before the run opens. */
  it('passes the contract to every E2E config, and ships no contract test', () => {
    for (const config of [
      'vitest.e2e.config.ts',
      'vitest.smoke.config.ts',
      'vitest.e2e.full.config.ts',
    ]) {
      expect(app[config], config).toContain(
        "contract: './src/contract/contract.ts'",
      )
    }

    expect(app).not.toHaveProperty([
      'src/contract.e2e.test.ts',
    ])
  })

  /** A document only exists for a project `Server.create` is told about. */
  it('starts the local app publishing the document of every audience the contract declares', () => {
    expect(app['e2e/support/local-api.ts']).toContain(
      'projects: audiencesOf(contract).map((audience) => ({',
    )
  })

  it('references the domains its route contracts pick from, and no contract package', () => {
    expect(app['tsconfig.build.json']).toContain(
      '../../domains/iam/tsconfig.build.json',
    )
    expect(app['tsconfig.build.json']).not.toContain('packages/contract')
  })
})

/** The operations of every route contract the project is written with, by the tag its E2E carries. */
function declaredOperations(contract: Record<string, string>): string[] {
  return Object.entries(contract)
    .filter(([path]) => path.endsWith('.controller.contract.ts'))
    .flatMap(([, source]) => source.split('defineRoute({').slice(1))
    .map((route) => {
      const option = (name: string) =>
        new RegExp(`^ {4}${name}: '([^']+)',`, 'mu').exec(route)?.[1] ?? ''

      return `@${option('audience')}.${option('operationId')}:default`
    })
    .sort()
}

describe('every operation of the contract is called by an E2E test', () => {
  const contract = generateContractFiles({
    audiences: [
      'console',
      'backoffice',
    ],
    features: WORKSPACES,
    locales: [
      'en',
    ],
    project: 'acme',
    scope: '@acme',
  }).api
  const exempted = [
    ...(contract['e2e/scenarios.exempt.ts'] ?? '').matchAll(
      /^ {2}'(@[^']+)':/gmu,
    ),
  ].map((match) => match[1] ?? '')
  const operations = declaredOperations(contract)
  const titles = Object.entries(app)
    .filter(([path]) => path.endsWith('.e2e.test.ts'))
    .flatMap(([, source]) => [
      ...source.matchAll(/^ *it\('((?:\\.|[^'\\])*)'/gmu),
    ])
    .map((match) => match[1] ?? '')

  it('spells a tag as the contract publishes the operation', () => {
    expect(scenarioTag('POST', 'console', 'session:sign-out', 'default')).toBe(
      '@console.signOut:default',
    )
    expect(scenarioTag('POST', 'auth', 'sign-in-with-code', 'default')).toBe(
      '@auth.signInWithCode:default',
    )
  })

  it('reads the operations of the three audiences', () => {
    expect(operations).toContain('@auth.signInWithProvider:default')
    expect(operations).toContain('@backoffice.suspendOrganization:default')
    expect(operations).toContain('@console.switchWorkspace:default')
    expect(operations.join('\n')).not.toContain('@.')
  })

  it.each(operations.filter((tag) => !exempted.includes(tag)))(
    'writes %s in the title of one e2e test',
    (tag) => {
      expect(
        titles.filter((title) => title.split(' ').includes(tag)),
      ).toHaveLength(1)
    },
  )

  it('tags no scenario but the default: a refusal is asserted in its domain', () => {
    expect(
      titles.filter((title) => /@\w+\.\w+:(?!default\b)/u.test(title)),
    ).toEqual([])
  })

  it('exempts only the operations no test can call, and says why, outside the contract', () => {
    expect(exempted.sort()).toEqual([
      '@auth.createTransaction:default',
      '@auth.refreshSession:default',
      '@auth.signInWithProvider:default',
    ])
    expect(contract['src/contract/contract.ts']).not.toContain(
      'unreproducibleScenarios',
    )
    expect(titles.join('\n')).not.toMatch(new RegExp(exempted.join('|'), 'u'))
  })
})

describe('the profile PATCH', () => {
  /**
   * `i18n.resolve` reads an Accept-Language header: `nl` came back as the base
   * and `nl;q=1, pt;q=0.1` as Portuguese, both stored with a 200. The body
   * names one of the product's locales, exactly, or it is a 400.
   */
  it('takes only a locale the product ships, by its folder name', () => {
    expect(controller).toContain('body: updateProfileBody,')
    expect(controller).not.toContain('i18n.resolve')
    expect(controller).not.toContain('I18nService')
  })
})

describe('the events on the local AWS', () => {
  const module = apiModulesOf(app)
  const schema = app['src/config/config.schema.ts'] ?? ''

  it('always publishes to a bus — Floci with AWS_ENDPOINT_URL, through the emulator option — never in memory', () => {
    expect(module).toContain(
      "const localEndpoint = configService.get('AWS_ENDPOINT_URL')",
    )
    expect(module).not.toContain("'memory'")
    expect(module).not.toContain('eventBusName ?')
    expect(module).toContain("busName: configService.get('EVENT_BUS_NAME'),")
    expect(module).toContain(
      "...(localEndpoint && {\n              emulator: localEndpoint,\n              region: 'us-east-1',\n            }),",
    )
    // The emulator's keys are the library's: the API never writes one.
    expect(module).not.toMatch(/accessKeyId|secretAccessKey/u)
  })

  it('takes AWS_ENDPOINT_URL from the catalog, never with a validator of its own', () => {
    expect(schema).toMatch(/\.\.\.envSchema\([^)]*'AWS_ENDPOINT_URL',/u)
    expect(schema).not.toContain('AWS_ENDPOINT_URL:')
    expect(schema).not.toContain('unsetWhenEmpty')
  })
})

describe('the API logger', () => {
  const module = apiModulesOf(app)
  const schema = app['src/config/config.schema.ts'] ?? ''

  /**
   * Without `LoggerModule`, `Server.create` keeps Nest's console logger:
   * the errors the API answers were printed unmasked, the address of a
   * refused sign-up included.
   */
  it('registers LoggerModule on stdout, after the config it reads', () => {
    expect(module).toContain(
      "import { LoggerModule } from '@turystack/nestjs-logger'",
    )
    expect(module).toContain('LoggerModule.register((config) => ({')
    expect(module).toContain("adapter: 'cloudwatch',")
    expect(module).toContain("mode: 'stdout',")
    expect(module).toContain("service: 'api',")
    // The deploy stage, not NODE_ENV: dev and prod both run production builds.
    expect(module).toContain("stage: config.get('STAGE'),")
    expect(schema).toMatch(/\.\.\.envSchema\([^)]*'STAGE',/u)
    expect(module).toContain("level: config.get('LOG_LEVEL'),")
    expect(module.indexOf('ConfigModule.register(')).toBeLessThan(
      module.indexOf('LoggerModule.register('),
    )
  })

  it('passes no contact list to redact: the logger masks secrets only', () => {
    expect(module).not.toContain('redact:')
    expect(module).not.toMatch(/'email',\s+'phone'/u)
  })

  it('reads the level from the environment, info by default', () => {
    // The validator is the catalog's: `envSchema` spreads it in.
    expect(schema).toMatch(/\.\.\.envSchema\([^)]*'LOG_LEVEL',/u)
    expect(ENV.LOG_LEVEL.schema.parse(undefined)).toBe('info')
    expect(ENV.LOG_LEVEL.schema.safeParse('verbose').success).toBe(false)
  })
})

/**
 * The e2e suite writes people and organizations. Pointed at the development
 * database it mixes them into the data a person works with, so the harness
 * runs only on a database of its own — the generated modules, executed here.
 */
describe('the e2e database', () => {
  const DEVELOPMENT = 'postgresql://acme:acme@localhost:5432/acme'
  const E2E = 'postgresql://acme:acme@localhost:5432/acme_e2e'

  type Environment = Record<string, string | undefined>

  async function load(envFile = `DATABASE_URL=${DEVELOPMENT}\n`) {
    const directory = await mkdtemp(join(tmpdir(), 'e2e-database-'))

    await mkdir(join(directory, 'e2e/support'), {
      recursive: true,
    })

    for (const file of [
      'e2e/support/database.ts',
      'e2e/support/local-target.ts',
    ]) {
      await writeFile(join(directory, file), app[file] ?? '', 'utf8')
    }

    await writeFile(join(directory, '.env'), envFile, 'utf8')

    const database = (await import(
      join(directory, 'e2e/support/database.ts')
    )) as {
      e2eEnvironment: (shell: Environment, file: string) => Environment
    }
    const global = (await import(
      join(directory, 'e2e/support/local-target.ts')
    )) as {
      seedInvocation: (env: Environment) => {
        args: string[]
        command: string
        environment: Environment
      }
    }

    return {
      cleanup: () =>
        rm(directory, {
          force: true,
          recursive: true,
        }),
      environment: (shell: Environment) =>
        database.e2eEnvironment(shell, join(directory, '.env')),
      seedInvocation: global.seedInvocation,
    }
  }

  it('points DATABASE_URL at E2E_DATABASE_URL, filling the rest from .env', async () => {
    const { cleanup, environment } = await load(
      `DATABASE_URL=${DEVELOPMENT}\nLOG_LEVEL=info\n`,
    )
    const env = environment({
      E2E_DATABASE_URL: E2E,
    })

    expect(env.DATABASE_URL).toBe(E2E)
    expect(env.LOG_LEVEL).toBe('info')
    await cleanup()
  })

  /**
   * The seed is what writes the roles: run with the development URL it would
   * seed the wrong database while the suite reads the right one.
   */
  it('runs the seed with DATABASE_URL pointed at the e2e database', async () => {
    const { cleanup, environment, seedInvocation } = await load()
    const seed = seedInvocation(
      environment({
        E2E_DATABASE_URL: E2E,
      }),
    )

    expect([
      seed.command,
      ...seed.args,
    ]).toEqual([
      'pnpm',
      '--filter',
      './apps/api',
      'exec',
      'tsx',
      'src/database/seed.ts',
    ])
    expect(seed.environment.DATABASE_URL).toBe(E2E)
    expect(seed.environment.E2E_DATABASE_URL).toBe(E2E)
    await cleanup()
  })

  it('refuses to run without E2E_DATABASE_URL', async () => {
    const { cleanup, environment } = await load()

    expect(() => environment({})).toThrow('E2E_DATABASE_URL is not set')
    await cleanup()
  })

  it('refuses a database whose name does not end in _e2e', async () => {
    const { cleanup, environment } = await load()

    expect(() =>
      environment({
        E2E_DATABASE_URL: 'postgresql://acme:acme@localhost:5432/acme_test',
      }),
    ).toThrow('an e2e database is named <name>_e2e')
    await cleanup()
  })

  /**
   * One database, many spellings. Each of these reaches the development
   * database of the .env file, so each is refused.
   */
  it.each([
    [
      'the scheme postgres:// instead of postgresql://',
      'postgres://acme:acme@localhost:5432/acme_e2e',
    ],
    [
      '127.0.0.1 instead of localhost',
      'postgresql://acme:acme@127.0.0.1:5432/acme_e2e',
    ],
    [
      '[::1] instead of localhost',
      'postgresql://acme:acme@[::1]:5432/acme_e2e',
    ],
    [
      'no port, which is 5432',
      'postgresql://acme:acme@localhost/acme_e2e',
    ],
    [
      'a query string',
      'postgresql://acme:acme@localhost:5432/acme_e2e?sslmode=disable',
    ],
    [
      'other credentials',
      'postgresql://other:secret@localhost:5432/acme_e2e',
    ],
  ])('refuses the development database spelled with %s', async (_how, url) => {
    const { cleanup, environment } = await load(
      'DATABASE_URL=postgresql://acme:acme@localhost:5432/acme_e2e\n',
    )

    expect(() =>
      environment({
        E2E_DATABASE_URL: url,
      }),
    ).toThrow('E2E_DATABASE_URL is the same database as DATABASE_URL')
    await cleanup()
  })

  /**
   * A DATABASE_URL exported in the shell hides the one in .env from the app,
   * not from the guard: both are development databases.
   */
  it('refuses the .env database even when the shell exports another DATABASE_URL', async () => {
    const { cleanup, environment } = await load(
      'DATABASE_URL=postgresql://acme:acme@localhost:5432/acme_e2e\n',
    )

    expect(() =>
      environment({
        DATABASE_URL: 'postgresql://acme:acme@db.internal:5432/acme',
        E2E_DATABASE_URL: E2E,
      }),
    ).toThrow('E2E_DATABASE_URL is the same database as DATABASE_URL')
    await cleanup()
  })

  it('accepts another database on the same server, or the same name on another one', async () => {
    const { cleanup, environment } = await load()

    expect(
      environment({
        E2E_DATABASE_URL: E2E,
      }).DATABASE_URL,
    ).toBe(E2E)
    expect(
      environment({
        E2E_DATABASE_URL: 'postgresql://acme:acme@localhost:55499/acme_e2e',
      }).DATABASE_URL,
    ).toBe('postgresql://acme:acme@localhost:55499/acme_e2e')
    await cleanup()
  })
})

/** The IAM model's wiring: the session ledger, step 2 of signing in, the outbox. */
describe('the IAM model in the API', () => {
  const appModule = apiModulesOf(app)
  const domainModule = app['src/modules/domains/iam.module.ts'] ?? ''

  it('keeps sessions in the session table, through the ledger', () => {
    expect(appModule).toContain('sessions: SessionLedger,')
    expect(domainModule).toContain('providers: iamProviders,')
  })

  it('keeps the sign-ins in progress in Postgres, so any API task finishes one another started', () => {
    expect(appModule).toContain(
      "import { PostgresqlOAuthCodeStore } from '@turystack/nestjs-oauth/postgresql'",
    )
    expect(appModule).toContain('store: PostgresqlOAuthCodeStore,')
    expect(appModule).not.toMatch(/CacheModule|nestjs-cache|REDIS_URL|redis/iu)
  })

  it('files src by role, with no adapters folder — an adapter lives in the domain that owns its port', () => {
    for (const file of [
      'src/main.ts',
      'src/app.module.ts',
      'src/modules/domains/iam.module.ts',
      'src/config/config.schema.ts',
      'src/contract/contract.ts',
      'src/contract/openapi.ts',
      'src/contract/design.ts',
      'src/database/seed.ts',
      'src/i18n/index.ts',
      'src/testing/iam-test-tenant.factory.ts',
      'src/testing/iam-test-operator.factory.ts',
    ]) {
      expect(
        {
          ...app,
          ...generateContractFiles({
            audiences: [
              'console',
              'backoffice',
            ],
            features: WORKSPACES,
            locales: [
              'en',
            ],
            project: 'acme',
            scope: '@acme',
          }).api,
        }[file],
        file,
      ).toBeDefined()
    }

    expect(
      Object.keys(app).filter((file) =>
        /^src\/(?:adapters|e2e)\/|^src\/(?:seed|config\.schema|iam-domain\.module|contract|openapi|design)\.ts$/u.test(
          file,
        ),
      ),
    ).toEqual([])
    expect(app['package.json']).toContain(
      '"database:seed": "node dist/database/seed.js"',
    )
    expect(app['package.json']).toContain('tsx src/contract/openapi.ts')
    expect(app['package.json']).toContain(
      '"e2e:serve": "tsx e2e/support/serve.ts"',
    )
  })

  it('drains on SIGTERM within the catalogued timeout', () => {
    expect(app['src/main.ts']).toContain(
      "shutdownTimeoutMilliseconds: config.get('SHUTDOWN_TIMEOUT_MILLISECONDS'),",
    )
    expect(app['src/config/config.schema.ts']).toContain(
      "    'SHUTDOWN_TIMEOUT_MILLISECONDS',",
    )
  })

  it('registers the controllers of every audience present', () => {
    for (const controller of [
      'InvitationController',
      'OrganizationController',
      'PasswordController',
      'MemberConsoleController',
      'WorkspaceConsoleController',
      'UserBackofficeController',
      'VerificationBackofficeController',
    ]) {
      expect(appModule).toContain(`    ${controller},`)
    }

    expect(appModule).not.toMatch(/Customer/u)
  })

  /** The domain publishes; the worker sends through SES — Floci's locally, where the test inbox reads it. */
  it('sends codes and links through the worker, read on Floci’s SES locally, never kept in the API’s memory', () => {
    expect(appModule).toMatch(
      /NotificationsModule\.forRoot\(\(config\) => \(\{\s+email: \{\s+layout: \{\s+brand: emailBrand\(\),\s+stage: config\.get\('STAGE'\),\s+\},\s+\},\s+recipients: IamNotificationRecipients,\s+topics: iamTopics,\s+\}\)\),/u,
    )
    expect(appModule).not.toContain('EMAIL_FROM')
    expect(appModule).not.toContain('printInMemoryMessages')
    expect(appModule).toContain(
      ': localEndpoint\n            ? {\n                emulator: localEndpoint,\n              }\n            : undefined,',
    )
    expect(app).not.toHaveProperty([
      'src/adapters/iam-sender/outbox.iam-sender.ts',
    ])
    expect(domainModule).not.toContain('IAM_SENDER')
  })

  it('hands the test audience a tenant and an operator through the factories of src/testing, each with its unit test', () => {
    expect(appModule).toContain('tenantFactory: IamTestTenantFactory,')
    expect(appModule).toContain('operatorFactory: IamTestOperatorFactory,')
    expect(appModule).toContain(
      "import { IamTestOperatorFactory } from '@/testing/iam-test-operator.factory.js'",
    )

    for (const factory of [
      'src/testing/iam-test-tenant.factory',
      'src/testing/iam-test-operator.factory',
    ]) {
      expect(app[`${factory}.ts`]).toBeDefined()
      expect(app[`${factory}.test.ts`]).toBeDefined()
    }

    const operator = app['src/testing/iam-test-operator.factory.ts'] ?? ''

    expect(operator).toContain('slug: PLATFORM_ORGANIZATION_SLUG,')
    expect(operator).toContain('key: OPERATOR_ROLE_KEY,')
    expect(operator).toContain(
      'await this.completeSignInOrchestrator.execute({',
    )
    expect(operator).toContain(
      'operator_password: found ? undefined : password,',
    )
  })

  it('founds an organization on every sign-up', () => {
    for (const source of [
      account,
      session,
    ]) {
      expect(source).not.toContain('getClient(transaction.client_id)?.signUp')
    }
  })

  it('writes no console controller for a repository without the console', () => {
    const backofficeOnly = generateApiFiles({
      audiences: [
        'backoffice',
      ],
      baseLocale: 'en',
      dependencies: {},
      devDependencies: {},
      features: WORKSPACES,
      instance: 54_321,
      locales: [
        'en',
      ],
      name: 'api',
      project: 'acme',
      scope: '@acme',
    })

    expect(
      Object.keys(backofficeOnly).filter((path) =>
        path.startsWith('src/controllers/console/'),
      ),
    ).toEqual([])
    expect(apiModulesOf(backofficeOnly)).not.toContain(
      'MemberConsoleController',
    )
  })
})

describe('the sign-up locale the account e2e test asks for', () => {
  const accountE2eOf = (locales: ('en' | 'es' | 'pt-br')[]) =>
    generateApiFiles({
      audiences: [
        'console',
      ],
      baseLocale: locales[0] ?? 'en',
      dependencies: {},
      devDependencies: {},
      features: WORKSPACES,
      instance: 54_321,
      locales,
      name: 'api',
      project: 'acme',
      scope: '@acme',
    })['e2e/auth/iam/account.e2e.test.ts'] ?? ''

  /**
   * A project may ship one locale alone: the test may only expect a locale the
   * product resolves to, so it asks for a language no project ships first and
   * lands on the base.
   */
  it('expects the base in a product with one locale', () => {
    const e2e = accountE2eOf([
      'en',
    ])

    expect(e2e).toContain(".set('Accept-Language', 'nl-NL,nl;q=0.9,en;q=0.8')")
    expect(e2e).toContain("locale: 'en',")
    expect(e2e).not.toContain('pt-br')
  })

  it('asks for the second locale when the product ships several', () => {
    const e2e = accountE2eOf([
      'en',
      'pt-br',
      'es',
    ])

    expect(e2e).toContain(".set('Accept-Language', 'pt-BR,pt;q=0.9,en;q=0.8')")
    expect(e2e).toContain("locale: 'pt-br',")
  })

  it('asks for a locale other than the base, whichever comes first', () => {
    expect(
      signUpLocale({
        baseLocale: 'pt-br',
        locales: [
          'pt-br',
          'en',
        ],
      }),
    ).toEqual({
      acceptLanguage: 'en-US,en;q=0.9,pt;q=0.8',
      expected: 'en',
    })
  })

  it.each([
    [
      'en',
    ],
    [
      'es',
      'en',
    ],
    [
      'pt-br',
      'es',
      'en',
    ],
  ] as const)('expects a locale the product ships: %j', (...locales) => {
    const { expected } = signUpLocale({
      baseLocale: locales[0],
      locales,
    })

    expect(locales).toContain(expected)
  })
})

describe('social sign-in (every provider the library verifies)', () => {
  it('registers the four providers from their own keys, each off while its id is unset', () => {
    const appModule = apiModulesOf(app)
    const configSchema = app['src/config/config.schema.ts'] ?? ''

    for (const key of [
      'APPLE_CLIENT_ID',
      'FACEBOOK_APP_ID',
      'FACEBOOK_APP_SECRET',
      'GOOGLE_CLIENT_ID',
      'MICROSOFT_CLIENT_ID',
      'MICROSOFT_TENANT_ID',
    ]) {
      expect(appModule).toContain(`config.get('${key}')`)
      expect(configSchema).toContain(`'${key}',`)
    }

    expect(appModule).toMatch(
      /SocialAuthModule\.register\(\(config\) => \(\{\s+apple: [\s\S]*facebook: [\s\S]*google: [\s\S]*microsoft: /u,
    )
  })
})

describe('the access declaration', () => {
  it('hands AccessModule every audience the catalogue declares, so a route outside its audience stops the boot', () => {
    const module = apiModulesOf(app)

    expect(module).toContain('audiences: AUDIENCE_ACCESS,')
    expect(module).toMatch(
      /import \{ AUDIENCE_ACCESS,[^}]*\} from '@acme\/iam'/u,
    )
  })

  it('declares in the catalogue each audience create writes, with the marker add audience fills', () => {
    const catalogue =
      iamDomainSources('@acme', WORKSPACES)[
        'src/entities/permission/permission.constants.ts'
      ] ?? ''
    const declaration = catalogue.slice(
      catalogue.indexOf('export const AUDIENCE_ACCESS'),
    )

    for (const audience of [
      'auth',
      'backoffice',
      'console',
      'test',
    ]) {
      expect(declaration).toContain(`  ${audience}: {`)
    }

    expect(declaration).toContain('  // turystack:audience-access')
  })
})

describe('the sign-out of an added audience', () => {
  it('signs out the clients its access declaration names', () => {
    const files = generateAudienceApiFiles(
      'member',
      '@acme',
      WORKSPACES,
      'customer',
    )
    const controller =
      files['src/controllers/member/iam/session/session.controller.ts'] ?? ''

    expect(controller).toContain("import { AUDIENCE_ACCESS } from '@acme/iam'")
    expect(controller).toContain(
      'await this.sessionSignOut.execute(request, response, AUDIENCE_ACCESS.member.clients)',
    )
    expect(controller).not.toContain("execute(request, response, 'member')")
  })
})

describe('the profile of an audience where the data belongs to the person', () => {
  it.each([
    [
      'shop',
      'shop',
      'customer',
    ],
    [
      'helpdesk',
      'backoffice',
      'platform',
    ],
  ])('reads in %s the role its people hold', (audience, namespace, role) => {
    const controller =
      generateAudienceApiFiles(
        audience,
        '@acme',
        featuresOf({
          tenancy: 'users',
        }),
        namespace,
      )[`src/controllers/${audience}/iam/profile/profile.controller.ts`] ?? ''

    expect(controller).toContain(`audience: '${role}',`)
    expect(controller).not.toContain('organization_id')
  })
})
