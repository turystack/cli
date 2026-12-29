import { describe, expect, it } from 'vitest'

import { featuresOf } from '../questions/features.js'
import { generateApiFiles, generateAudienceApiFiles } from './api.js'
import {
  generateContractFiles,
  iamPermissionCatalogueOf,
  mergeModules,
  renderAddedAudienceContracts,
  routeContractModule,
  routeContractPath,
} from './contract.js'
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

const generated = generateContractFiles({
  audiences: [
    'console',
    'backoffice',
  ],
  features: WORKSPACES,
  locales: [
    'en',
    'pt-br',
  ],
  project: 'acme',
  scope: '@acme',
})
/** The entity schemas, which the domain holds (`templates/iam`). */
const domainSchemas = Object.fromEntries(
  Object.entries(iamDomainSources('@acme', WORKSPACES)).filter(([path]) =>
    path.endsWith('.schema.ts'),
  ),
)
/** What the API holds and what the domain holds: their paths never meet. */
const files: Record<string, string> = {
  ...generated.api,
  ...domainSchemas,
}

const contracts = Object.entries(generated.api).filter(([path]) =>
  path.endsWith('.controller.contract.ts'),
)
/** The route contract beside a controller: `controllers/<audience>/iam/<resource>/`. */
const routeContract = (audience: string, resource: string) =>
  generated.api[routeContractPath(audience, resource)] ?? ''
const session = routeContract('auth', 'session')
const account = routeContract('auth', 'account')
/**
 * The profile every signed-in audience serves, its shape and its Design
 * mocks: the console's route contract declares them, and every other audience
 * declares its own copy.
 */
const profile = routeContract('console', 'profile')
const profileMocks = profile
/** Every source the routes are built from: route contracts, shared shapes and mocks. */
const everything = Object.entries(files)
  .filter(([path]) => {
    const isTypeScript = path.endsWith('.ts')

    if (!isTypeScript) {
      return false
    }

    const isTest = path.endsWith('.test.ts')

    return !isTest
  })
  .map(([, source]) => source)
  .join('\n')

describe('the contract at its two edges (PRJ-6)', () => {
  it('writes no package of its own: the API and the domain hold it', () => {
    expect(
      Object.keys(files).filter((path) => !path.startsWith('src/')),
    ).toEqual([
      'e2e/scenarios.exempt.ts',
    ])
    expect(files['package.json']).toBeUndefined()
    expect(generated.api['src/contract/contract.ts']).toContain(
      'defineContract({',
    )
  })

  it('puts every route contract beside the controller that serves it (CTL-12)', () => {
    expect(contracts.length).toBeGreaterThan(20)
    expect(
      contracts
        .map(([path]) => path)
        .filter(
          (path) =>
            !/^src\/controllers\/[a-z-]+\/(?:audit|iam)\/([a-z-]+)\/\1\.controller\.contract\.ts$/u.test(
              path,
            ),
        ),
    ).toEqual([])
  })

  /** The domain imports nothing from the API; the API imports the domain. */
  it('picks every request and response from the entity schemas of the domain', () => {
    for (const [path, source] of Object.entries(domainSchemas)) {
      expect(`${path} ${source}`).not.toMatch(
        /from '@\/controllers|@acme\/api/u,
      )
    }
    expect(routeContract('console', 'role')).toContain("from '@acme/iam'")
    expect(routeContract('console', 'role')).not.toMatch(/from '@\/iam\//u)
  })

  /** What each frontend's SDK is generated from: written from source, with no server. */
  it('writes one OpenAPI document per audience', () => {
    const openapi = files['src/contract/openapi.ts'] ?? ''

    expect(openapi).toContain('audiencesOf(contract)')
    expect(openapi).toContain('contractDocument(contract, audience)')
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the generated script's source text, interpolation included
    expect(openapi).toContain('`${audience}.json`')
  })

  it('serves the mock with the fake session of the console', () => {
    const design = files['src/contract/design.ts'] ?? ''

    expect(design).toContain("client_id: 'console',")
    // The runtime reads `PORT` itself: `process.env` here is a finding.
    expect(design).not.toContain('process.env')
    expect(design).toContain('redirect_uri: CONSOLE_CALLBACK,')
    expect(design).toContain(
      `import { CONSOLE_CALLBACK } from '${routeContractModule('auth', 'session')}'`,
    )
    expect(session).toContain(
      "CONSOLE_CALLBACK = 'http://console.acme.localhost:1356/callback'",
    )
  })

  it('answers a sign-in with a redirect to the callback, and lists its origin for the mocks', () => {
    const contract = files['src/contract/contract.ts'] ?? ''

    expect(session).toContain("type: 'redirect' as const,")
    expect(session).not.toContain('redirect_to')
    expect(contract).toContain(
      "import { allowRedirectOrigins } from '@turystack/nestjs-oauth/contract'",
    )
    expect(contract).toContain(
      `import { CONSOLE_CALLBACK, sessionAuthRoutes } from '${routeContractModule('auth', 'session')}'`,
    )
    expect(contract).toContain(
      'allowRedirectOrigins([\n  new URL(CONSOLE_CALLBACK).origin,\n])',
    )
    expect(contract.indexOf('allowRedirectOrigins([')).toBeLessThan(
      contract.indexOf('defineContract({'),
    )
  })

  it('derives the 401 and the 403 from the audiences the guards read (CTL-20)', () => {
    const contract = generated.api['src/contract/contract.ts'] ?? ''

    expect(contract).toContain("import { AUDIENCE_ACCESS } from '@acme/iam'")
    expect(contract).toContain('defineContract({\n  access: AUDIENCE_ACCESS,\n')

    // The one public route of a signed-in audience says so.
    for (const audience of [
      'console',
      'backoffice',
    ]) {
      const signOut = routeContract(audience, 'session')

      expect(signOut.match(/access: 'public'/gu)).toHaveLength(1)
      expect(signOut).toMatch(
        /access: 'public',(?:(?!defineRoute)[\s\S])*operationId: 'signOut'/u,
      )
    }
  })

  it('has every aggregate of the domain', () => {
    expect(
      Object.keys(files)
        .filter((path) => path.endsWith('.schema.ts'))
        .sort(),
    ).toEqual([
      'src/entities/invitation/invitation.schema.ts',
      'src/entities/membership/membership.schema.ts',
      'src/entities/organization/organization.schema.ts',
      'src/entities/otp/otp.schema.ts',
      'src/entities/permission/permission.schema.ts',
      'src/entities/role/role.schema.ts',
      'src/entities/session/session.schema.ts',
      'src/entities/user-social-identity/user-social-identity.schema.ts',
      'src/entities/user/user.schema.ts',
      'src/entities/workspace/workspace.schema.ts',
    ])
  })

  /**
   * One module out of several: what the console's route contract holds for
   * every audience goes ahead of its routes, each import named once.
   */
  it('merges the shared shapes into their owner, imports once', () => {
    const merged = mergeModules([
      "import { z } from 'zod'\nimport { userSchema } from '@acme/iam'\n\nexport const a = z.object({})\n",
      "import type { z } from 'zod'\nimport { iamExceptions, roleSchema } from '@acme/iam'\n\nexport const c = [a]\n",
    ])

    expect(merged).toBe(
      "import { z } from 'zod'\nimport { iamExceptions, roleSchema, userSchema } from '@acme/iam'\n\nexport const a = z.object({})\n\nexport const c = [a]\n",
    )
    expect(profile.indexOf('export const profileResponse')).toBeLessThan(
      profile.indexOf('export const profileConsoleRoutes'),
    )
    expect(profile).not.toContain(
      `from '${routeContractModule('console', 'profile')}'`,
    )
  })

  /**
   * What a generated client calls each type (`TAB-16`): every closed set and
   * every shape a route publishes for one entity carries its name, spelled in
   * full, and no two schemas of one audience share one — each audience
   * declares its own copy of what another also publishes, under the same name.
   */
  it('names every closed set and every entity it publishes', () => {
    const named = [
      ...everything.matchAll(
        /\.meta\(\{\n(?:\s+\w+: [^\n]+\n)*?\s+id: '(\w+)',\n/gu,
      ),
    ].map((match) => match[1] ?? '')
    const enums = [
      ...everything.matchAll(
        /^export const (\w+Schema) = z\.enum\(\w+\)\.meta\(\{\n([\s\S]*?)\n\}\)/gmu,
      ),
    ]

    expect(enums.length).toBeGreaterThan(10)
    expect(
      enums
        .filter(([, , meta]) => !/\bid: '/u.test(meta ?? ''))
        .map(([, name]) => name),
    ).toEqual([])
    expect(named).toEqual(
      expect.arrayContaining([
        'Invitation',
        'InvitationStatus',
        'Member',
        'MembershipStatus',
        'Organization',
        'OrganizationKind',
        'OrganizationStatus',
        'OrganizationWorkspaceMode',
        'OtpChannel',
        'OtpPurpose',
        'OwnOrganization',
        'PermissionAudience',
        'PermissionKey',
        'PlatformOrganization',
        'PlatformRole',
        'PlatformUser',
        'Profile',
        'Role',
        'RoleKind',
        'Session',
        'SessionClient',
        'SessionMethod',
        'SessionRevokeReason',
        'SessionStatus',
        'UserSocialIdentityProvider',
        'Workspace',
      ]),
    )

    const idsOf = (source: string) =>
      [
        ...source.matchAll(
          /\.meta\(\{\n(?:\s+\w+: [^\n]+\n)*?\s+id: '(\w+)',\n/gu,
        ),
      ].map((match) => match[1] ?? '')
    const domainIds = Object.values(domainSchemas).flatMap(idsOf)

    for (const audience of [
      'auth',
      'console',
      'backoffice',
    ]) {
      const audienceIds = [
        ...domainIds,
        ...Object.entries(generated.api)
          .filter(([path]) => path.startsWith(`src/controllers/${audience}/`))
          .flatMap(([, source]) => idsOf(source)),
      ]

      expect(new Set(audienceIds).size, audience).toBe(audienceIds.length)
    }
  })

  it('leaves its mocks to the gate, and the operations no test can call to the suite', () => {
    expect(files).not.toHaveProperty([
      'src/contract/contract.test.ts',
    ])
    expect(files['src/contract/contract.ts']).not.toContain(
      'unreproducibleScenarios',
    )
    expect(files['e2e/scenarios.exempt.ts']).toContain(
      'export const unreproducibleScenarios = {',
    )
  })
})

describe('the contract', () => {
  /**
   * A new column leaves the API only when someone chooses it. `.omit()` would
   * publish it by default, which is the leak this rule exists to stop.
   */
  it('composes responses with .pick(), never .omit()', () => {
    for (const [, source] of contracts) {
      expect(source).not.toContain('.omit(')
    }

    expect(profile).toContain('user: userSchema\n      .pick({')
    expect(profile).toContain('organization: organizationSchema\n      .pick({')
    // Null for a session that acts for no organization.
    expect(profile).toContain('      })\n      .nullable(),\n    workspaces:')
    expect(profile).toContain('workspaceSchema.pick({')
    expect(profile).toContain('role: roleSchema\n      .pick({')
    expect(profile).not.toContain('password_hash')
  })

  it('derives what no column holds with .extend()', () => {
    expect(profile).toContain('.extend({\n        email_verified: z.boolean()')
  })

  it('offers the locales the product ships', () => {
    expect(profile).toContain("  'en',\n  'pt-br',\n] as const")
    expect(profile).toContain(
      'locale: userSchema.shape.locale\n      .pipe(z.enum(LOCALES))',
    )
  })

  /** One route per thing the API serves, the OAuth lib's left to the mock. */
  it('declares every route of the API, with literals', () => {
    const routes = (source: string, audience: string) =>
      [
        ...source.matchAll(
          new RegExp(
            `audience: '${audience}',[\\s\\S]*?method: '(\\w+)',[\\s\\S]*?path: '([^']+)',`,
            'gu',
          ),
        ),
      ]
        .map((match) => `${match[1]} ${match[2]}`)
        .sort()

    expect(routes(`${account}${session}`, 'auth')).toEqual([
      'POST code',
      'POST sign-in',
      'POST sign-in-with-code',
      'POST sign-up',
      'POST social',
    ])

    for (const audience of [
      'console',
      'backoffice',
    ]) {
      expect(routes(routeContract(audience, 'profile'), audience)).toEqual([
        'GET profile',
        'PATCH profile',
      ])
      expect(routes(routeContract(audience, 'session'), audience)).toEqual(
        [
          'DELETE sessions/{session_id}',
          'GET sessions',
          'POST session:sign-out',
          ...(audience === 'console'
            ? [
                'POST session:switch',
                'POST session:switch-workspace',
              ]
            : []),
          'POST sessions:revoke-others',
        ].sort(),
      )
    }
  })

  // Owner, 2026-12-02: the sessions are read page by page, so the list scrolls without end.
  it('pages the person’s sessions, and gives the Design a list of many and one of the session alone', () => {
    const wire = routeContract('console', 'session')

    expect(wire).toContain(`export const sessionListQuery = QuerySchema({
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
})`)
    expect(wire).toContain(
      'export const sessionListResponse = PaginatedResponseSchema(sessionItem)',
    )
    expect(wire).toMatch(
      /^ {6}alone: sessionPage\(SESSIONS\.filter\(\(session\) => session\.current\)\),$/mu,
    )
    expect(wire).toMatch(/^ {6}many: sessionPage\(signedInEverywhere\(\)\),$/mu)
    expect(wire).not.toMatch(/\bstore\b|ContractRows/u)

    for (const audience of [
      'console',
      'backoffice',
    ]) {
      const list = routeContract(audience, 'session')
        .split('defineRoute({')
        .find((route) => route.includes("path: 'sessions',"))

      expect(list, audience).toContain('    query: sessionListQuery,\n')
      expect(list, audience).toContain('    response: sessionListResponse,\n')
    }
  })

  /** ARC-SEC-4: a field nobody declared is a 400, not something carried on. */
  it('refuses what a body did not declare', () => {
    for (const body of [
      'signUpBody',
      'signInBody',
      'codeBody',
      'requestCodeBody',
      'socialBody',
      'updateProfileBody',
      'emptyBody',
    ]) {
      const source = everything
      const start = source.indexOf(`export const ${body} =`)

      expect(start).toBeGreaterThan(-1)
      expect(source.slice(start, source.indexOf('\n\n', start))).toContain(
        '.strict()',
      )
    }
  })

  it('leaves out what the OAuth lib serves', () => {
    for (const [, source] of contracts) {
      expect(source).not.toMatch(
        /path: '(?:authorize|transaction|token|refresh)'/u,
      )
      expect(source).not.toContain("tag: 'OAuth'")
    }
  })

  /**
   * CTL-9 · ARC-CON-11: a custom method is an action route, so the contract
   * refuses to load one with no `impact`. Signing out reaches nothing but the
   * session, and a collection's action carries no `can`.
   */
  it('declares the sign-out action reaches nothing but the session', () => {
    const consoleSession = routeContract('console', 'session')
    const route = consoleSession.slice(
      consoleSession.indexOf("audience: 'console'"),
    )
    const call = route.slice(0, route.indexOf('}),'))

    expect(call).toContain("path: 'session:sign-out'")
    expect(call).toContain("impact: 'none',")
    expect(call).not.toContain('can:')
  })

  it('registers every route', () => {
    for (const routes of [
      'accountAuthRoutes',
      'sessionAuthRoutes',
      'profileConsoleRoutes',
      'sessionConsoleRoutes',
      'profileBackofficeRoutes',
      'sessionBackofficeRoutes',
    ]) {
      expect(files['src/contract/contract.ts']).toContain(`...${routes},`)
    }
  })

  it('gives every route a refusal, written or derived from its kind', () => {
    for (const source of [
      account,
      session,
      profileMocks,
    ]) {
      const mocks = source.split(/(?=^ +(?:function \w+Mocks|mocks: \{))/mu)

      for (const block of mocks.slice(1)) {
        expect(block).toMatch(/^ +(?:denied|error): /mu)
      }
    }

    for (const audience of [
      'console',
      'backoffice',
    ]) {
      expect(routeContract(audience, 'profile')).toContain("kind: 'read',")
      expect(routeContract(audience, 'profile')).toContain("kind: 'update',")
    }
  })

  /** ARC-CTR-14: what the schema or the catalogue already says is not written again. */
  it('writes no mock the route derives', () => {
    for (const [, source] of contracts) {
      expect(source).not.toMatch(/failure\(\s*\d+,\s*'iam\./u)
      expect(source).not.toMatch(/default: undefined/u)
    }
  })

  /**
   * The same person with no workspace: what the real API answers for an
   * organization without one. A null role is not a scenario — the guard reads
   * the permissions from the role, so the API refuses before it answers.
   */
  it('answers a list with an empty scenario the API can answer', () => {
    expect(profileMocks).toMatch(
      /empty: \{\s+\.\.\.signedIn\(audience\),\s+workspaces: \[\],/u,
    )
    expect(profileMocks).not.toContain('role: null')
  })

  /** A scenario a screen is validated against has to be one the API answers. */
  it.each([
    'oauth.invalid_grant',
    'social_auth.unauthorized',
    'validation.invalid_payload',
  ])('refuses with the real code %s', (code) => {
    expect(everything).toContain(`'${code}'`)
  })

  /** A catalogue code answers through its class: the real status, code and message. */
  it.each([
    'alreadyRegistered',
    'invalidCode',
    'invalidCredentials',
    'organizationNotFound',
  ])('refuses with the catalogue class iamExceptions.%s', (name) => {
    expect(everything).toContain(`iamExceptions.${name}`)
  })
})

/** Every signed-in audience answers for an organization: no customer audience is born. */
describe('the audiences a repository is born with', () => {
  it('holds no permission of a customer audience', () => {
    expect(
      iamDomainSources('@acme', WORKSPACES)[
        'src/entities/permission/permission.constants.ts'
      ],
    ).not.toContain("'customer:")
  })

  it('lets the organization be null, for an audience add audience writes', () => {
    expect(generated.api[routeContractPath('console', 'profile')]).toContain(
      '.nullable(),\n    workspaces:',
    )
  })

  it('asks every sign-up for the organization it founds', () => {
    expect(account).toMatch(
      /organization_name: RequiredStringSchema\(\{\s+max: 120,\s+\}\)\.meta\(/u,
    )
  })
})

/**
 * The IAM routes past sign-in and profile: each audience `create` writes gets
 * the person's sessions, password and verification; the console, the
 * organization's management; the backoffice, the reads across organizations.
 */
describe('the IAM routes of each audience', () => {
  const registry = generated.api['src/contract/contract.ts'] ?? ''

  it('registers the console and the backoffice routes of the audiences present', () => {
    for (const routes of [
      '...organizationAuthRoutes,',
      '...organizationConsoleRoutes,',
      '...memberConsoleRoutes,',
      '...invitationConsoleRoutes,',
      '...roleConsoleRoutes,',
      '...workspaceConsoleRoutes,',
      '...organizationBackofficeRoutes,',
      '...userBackofficeRoutes,',
      '...passwordConsoleRoutes,',
      '...verificationBackofficeRoutes,',
      '...passwordAuthRoutes,',
    ]) {
      expect(registry).toContain(routes)
    }

    expect(registry).not.toContain('passwordCustomerRoutes')
  })

  it('leaves out what an absent audience would serve', () => {
    const withoutBackoffice =
      generateContractFiles({
        audiences: [
          'console',
        ],
        features: WORKSPACES,
        locales: [
          'en',
        ],
        project: 'acme',
        scope: '@acme',
      }).api['src/contract/contract.ts'] ?? ''

    expect(withoutBackoffice).toContain('...passwordConsoleRoutes,')
    expect(withoutBackoffice).toContain('...memberConsoleRoutes,')
    expect(withoutBackoffice).not.toContain('userBackofficeRoutes')
  })

  /**
   * ARC-CTR-12: a route whose mocks answer a business code declares it from
   * the domain's catalogue, so the document publishes it and \`defineRoute\`
   * refuses a mock that answers another.
   */
  it('declares the catalogue codes each failing route answers', () => {
    expect(routeContract('console', 'role')).toContain(
      'exceptions: [\n      iamExceptions.roleAlreadyExists,\n      iamExceptions.permissionNotGrantable,\n    ],',
    )
    expect(routeContract('console', 'profile')).toContain(
      'exceptions: [\n      iamExceptions.organizationNotFound,\n    ],',
    )
    expect(routeContract('console', 'session')).toContain(
      'exceptions: [\n      iamExceptions.sessionNotFound,\n    ],',
    )
    expect(routeContract('backoffice', 'password')).toContain(
      'exceptions: [\n      iamExceptions.currentPasswordIncorrect,\n    ],',
    )

    for (const [path, source] of contracts) {
      for (const route of source.split('defineRoute({').slice(1)) {
        const mocks = route.slice(route.indexOf('mocks:'))
        const answersFailure = /\bfailure\(|\b[A-Z_]{4,}\b/u.test(
          mocks.slice(0, mocks.indexOf('\n    path:')),
        )

        if (answersFailure) {
          expect(`${path} ${route.slice(0, route.indexOf('mocks:'))}`).toMatch(
            /exceptions: \[/u,
          )
        }
      }
    }
  })

  it('states the impact and the can of every action it declares (CTL-9, ENT-9)', () => {
    const members = routeContract('console', 'member')
    const workspaces = routeContract('console', 'workspace')

    expect(members).toContain("path: 'members/{membership_id}/impact',")
    expect(members).toContain("can: 'guarded',")
    expect(workspaces).toContain("path: 'workspaces/{workspace_id}/impact',")
    expect(routeContract('console', 'invitation')).toContain(
      "path: 'invitations/{invitation_id}:revoke',",
    )
  })

  it('reads an invitation token from a header, never the URL (ARC-SEC-7)', () => {
    expect(routeContract('auth', 'invitation')).toContain(
      "'invitation-token': invitationTokenSchema,",
    )
    expect(
      domainSchemas['src/entities/invitation/invitation.schema.ts'],
    ).toContain('export const invitationTokenSchema = z.string().min(1).meta({')
  })
})

/**
 * The contract's mocks sign a Design in with the keys the domain seeds: the
 * copy the contract carries is the catalogue `iam.permissions.ts` writes,
 * key by key and in order, or a Protected action would be inert in the
 * Design and live in the product (or the reverse).
 */
describe('the keys a Design holds', () => {
  const catalogue =
    iamDomainSources('@acme', WORKSPACES)[
      'src/entities/permission/permission.constants.ts'
    ] ?? ''
  const seeded = [
    ...catalogue.matchAll(
      /\{\n {4}audience: '(\w+)',\n {4}description:\s+'([^']+)',\n {4}group: '(\w+)',\n {4}key: PERMISSION\.(\w+)\.(\w+)\.(\w+),\n {4}title: '([^']+)',\n {2}\}/gu,
    ),
  ].map(([, audience, description, group, , resource, action, title]) => [
    audience,
    `${audience}:${resource}.${action}`,
    description,
    group,
    title,
  ])

  it('are the catalogue the domain seeds, in its order', () => {
    expect(seeded).toHaveLength(iamPermissionCatalogueOf(WORKSPACES).length)
    expect(seeded).toEqual(
      iamPermissionCatalogueOf(WORKSPACES).map((entry) => [
        entry.audience,
        entry.key,
        entry.description,
        entry.group,
        entry.title,
      ]),
    )
  })

  it('are written into the profile contract of each audience, its keys alone, every one held by default', () => {
    const backofficeProfile = routeContract('backoffice', 'profile')

    expect(profileMocks).toContain("key: 'console:role.update',")
    expect(profileMocks).not.toContain("key: 'backoffice:user.read',")
    expect(backofficeProfile).toContain("key: 'backoffice:user.read',")
    expect(backofficeProfile).not.toContain("key: 'console:role.update',")
    expect(profileMocks).not.toContain("key: 'customer:profile.read',")
    expect(profileMocks).toContain('permissions: heldKeys(audience),')
    expect(backofficeProfile).toContain('permissions: heldKeys(audience),')
  })

  it('give the roles mock the member role the members mock holds', () => {
    const roles = routeContract('console', 'role')

    expect(roles).toContain("role_id: 'rol_00UTbRpot02sfVDyugrZeHey',")
    expect(roles).toContain("name: 'Membro',")
    expect(routeContract('console', 'member')).toContain(
      "role_id: 'rol_00UTbRpot02sfVDyugrZeHey',",
    )
  })
})

/**
 * IAM-29 (owner, 2026-12-01): every audience born with the person's own
 * security moves the account to another e-mail in two guarded steps — a code
 * to the new address, then the code back — each answering what it refuses.
 */
describe('the e-mail change of every born audience', () => {
  it.each([
    'console',
    'backoffice',
  ])('declares the request and the confirmation on %s', (audience) => {
    const contract = routeContract(audience, 'verification') ?? ''
    const request =
      /path: 'profile:request-email-change'/u.exec(contract) !== null &&
      /iamExceptions\.emailUnchanged,\s*iamExceptions\.otpLimitExceeded,/u.test(
        contract,
      )
    const confirmation =
      /path: 'profile:confirm-email-change'/u.exec(contract) !== null &&
      /iamExceptions\.emailTaken,\s*iamExceptions\.verificationFailed,/u.test(
        contract,
      )

    expect(request).toBe(true)
    expect(confirmation).toBe(true)
  })
})

/**
 * Owner, 2026-12-03: every audience declares the schemas its routes read in
 * its own contracts, even when another audience declares the same ones — a
 * file under `controllers/<audience>/` never imports another audience's.
 */
describe('each audience declares its own contract', () => {
  const context = {
    audiences: [
      'console',
      'backoffice',
    ],
    features: WORKSPACES,
    locales: [
      'en' as const,
      'pt-br' as const,
    ],
    project: 'acme',
    scope: '@acme',
  }
  const api: Record<string, string> = {
    ...generateApiFiles({
      audiences: context.audiences,
      baseLocale: 'en',
      dependencies: {},
      devDependencies: {},
      features: WORKSPACES,
      instance: 54_321,
      locales: context.locales,
      name: 'api',
      project: 'acme',
      scope: '@acme',
    }),
    ...generateContractFiles(context).api,
  }
  const partner: Record<string, string> = {
    ...generateAudienceApiFiles('partner', '@acme', WORKSPACES),
    ...renderAddedAudienceContracts(
      {
        ...context,
        audiences: [
          'partner',
        ],
      },
      'partner',
    ),
  }
  const crossImports = (files: Record<string, string>) =>
    Object.entries(files).flatMap(([path, source]) => {
      const audience = /^src\/controllers\/([a-z-]+)\//u.exec(path)?.[1]

      if (audience === undefined) {
        return []
      }

      return [
        ...source.matchAll(/from '@\/controllers\/([a-z-]+)\/[^']*'/gu),
      ]
        .filter((match) => match[1] !== audience)
        .map((match) => `${path}: ${match[0]}`)
    })

  it('leaves no controller or contract importing another audience', () => {
    expect(crossImports(api)).toEqual([])
  })

  it('writes every route contract whole, importing nothing from itself', () => {
    const selfImports = Object.entries({
      ...api,
      ...partner,
    })
      .filter(([path]) => path.endsWith('.controller.contract.ts'))
      .filter(([path, source]) =>
        source.includes(
          `from '@/${path.slice('src/'.length, -'.ts'.length)}.js'`,
        ),
      )
      .map(([path]) => path)

    expect(selfImports).toEqual([])
  })

  it('declares in the backoffice the schemas it used to import from the console', () => {
    expect(api[routeContractPath('backoffice', 'password')]).toContain(
      'export const changePasswordBody = z',
    )
    expect(api[routeContractPath('backoffice', 'profile')]).toContain(
      'export const profileResponse = z',
    )
    expect(api[routeContractPath('backoffice', 'session')]).toContain(
      'export const emptyBody = z',
    )
    expect(api[routeContractPath('backoffice', 'verification')]).toContain(
      'export const emailChangeConfirmationBody = z',
    )
    expect(api[routeContractPath('backoffice', 'member')]).toContain(
      'export const memberListQuery = QuerySchema(',
    )
    expect(api[routeContractPath('auth', 'organization')]).toContain(
      'export const ownOrganizationItem = organizationSchema',
    )
    expect(api[routeContractPath('auth', 'session')]).toContain(
      'export type NextActionResponse = z.infer<typeof nextActionResponseSchema>',
    )
    expect(api[routeContractPath('auth', 'session')]).toContain(
      'export const requestCodeResponse = otpDispatchSchema',
    )
  })

  it('declares a shared schema only where an audience reads it', () => {
    const authOrganization = api[routeContractPath('auth', 'organization')]

    expect(authOrganization).not.toContain('export const memberItem')
    expect(authOrganization).not.toContain('export const acmeOrganization')
    expect(api[routeContractPath('auth', 'session')]).not.toContain(
      'export const verificationCodeBody',
    )
  })

  it('writes no comment into a controller or a contract', () => {
    const commented = Object.entries({
      ...api,
      ...partner,
    })
      .filter(([path]) => path.startsWith('src/controllers/'))
      .filter(([, source]) => /^\s*(?:\/\/|\/\*)/mu.test(source))
      .map(([path]) => path)

    expect(commented).toEqual([])
  })

  it('gives an audience add audience writes its own profile and sign-out', () => {
    const partnerProfile = partner[routeContractPath('partner', 'profile')]
    const partnerSession = partner[routeContractPath('partner', 'session')]

    expect(crossImports(partner)).toEqual([])
    expect(partnerProfile).toContain('export const profileResponse = z')
    expect(partnerProfile).toContain('export function profileMocks(')
    expect(partnerSession).toContain('export const emptyBody = z')
    expect(partnerSession).toContain('export function signOutMocks()')
    expect(partnerSession).not.toContain('export function sessionMocks()')
  })
})

/**
 * A contract imports from the iam package only what its barrel exports: a
 * name the domain declares but `src/index.ts` leaves out compiles nowhere
 * the template test looks, and fails `create` at the SDK step.
 */
describe('what the contracts import from the iam package', () => {
  const barrel = iamDomainSources('@acme', WORKSPACES)['src/index.ts'] ?? ''
  const exported = new Set(
    [
      ...barrel.matchAll(/export (?:type )?\{([^}]*)\}/gu),
    ].flatMap((match) =>
      (match[1] ?? '')
        .split(',')
        .map((name) => name.trim().replace(/^type\s+/u, ''))
        .filter((name) => name !== ''),
    ),
  )

  it('is every name the barrel exports', () => {
    const missing = contracts.flatMap(([path, source]) =>
      [
        ...source.matchAll(/import (?:type )?\{([^}]*)\} from '@acme\/iam'/gu),
      ].flatMap((match) =>
        (match[1] ?? '')
          .split(',')
          .map((name) => name.trim().replace(/^type\s+/u, ''))
          .filter((name) => name !== '' && !exported.has(name))
          .map((name) => `${path}: ${name}`),
      ),
    )

    expect(exported.size).toBeGreaterThan(0)
    expect(missing).toEqual([])
  })
})
