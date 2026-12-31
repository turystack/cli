import { describe, expect, it } from 'vitest'

import { apiModulesOf } from '../../../testing/api-modules.js'
import { featuresOf } from '../questions/features.js'
import { generateApiFiles } from './api.js'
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

function apiOf(features: Parameters<typeof generateApiFiles>[0]['features']) {
  return generateApiFiles({
    audiences: [
      'console',
      'backoffice',
    ],
    baseLocale: 'pt-br',
    dependencies: {},
    devDependencies: {},
    features,
    instance: 54_321,
    locales: [
      'pt-br',
      'en',
    ],
    name: 'api',
    project: 'acme',
    scope: '@acme',
  })
}

const api = apiOf(WORKSPACES)
const iam = iamDomainSources('@acme', WORKSPACES)
const contracts = generateContractFiles({
  audiences: [
    'console',
    'backoffice',
  ],
  features: WORKSPACES,
  locales: [
    'pt-br',
    'en',
  ],
  project: 'acme',
  scope: '@acme',
}).api
const CONSOLE = 'src/controllers/console/iam'

function read(files: Readonly<Record<string, string>>, path: string): string {
  const source = files[path]

  if (source === undefined) {
    throw new Error(`the generator writes no ${path}`)
  }

  return source
}

function operation(path: string): string {
  const name = path.split('/').at(-1)
  const kind = path.startsWith('orchestrators/') ? 'orchestrator' : 'use-case'

  return read(iam, `src/${path}/${name}.${kind}.ts`)
}

describe('the API compiles and starts against today’s libraries', () => {
  it('gives each provider every client id it accepts, as a list', () => {
    const app = apiModulesOf(api)

    expect(app.match(/clientIds: \[/gu)).toHaveLength(3)
  })

  it('hands the next action on as the library answers it, never a bare url', () => {
    const controllers = Object.entries(api).filter(([path]) =>
      /^src\/controllers\/auth\/.*\.controller\.ts$/u.test(path),
    )

    expect(operation('use-cases/session/complete-authorization')).toContain(
      'Promise<SignInNextAction>',
    )
    expect(controllers.length).toBeGreaterThan(3)

    for (const [, source] of controllers) {
      expect(source).not.toMatch(/type: 'redirect'/u)
    }
  })

  it('declares the native routes the library always serves, or the E2E suite refuses the API', () => {
    expect(read(api, 'src/contract/routes/oauth.ts')).toContain(
      "path: 'transactions',",
    )
    expect(read(api, 'src/contract/routes/oauth.ts')).toContain(
      "path: 'session:refresh',",
    )
    expect(read(contracts, 'src/contract/contract.ts')).toContain(
      '...oauthAuthRoutes,',
    )
  })

  it('declares the refresh grace of an app only in a project that has one', () => {
    const withApp = apiOf(
      new Set([
        ...WORKSPACES,
        'native_app',
      ]),
    )

    expect(apiModulesOf(withApp)).toContain('refreshTokenSecret:')
    expect(apiModulesOf(api)).not.toContain('refreshTokenSecret')
  })
})

describe('what a session of one workspace reaches', () => {
  it('acts with the role of its workspace, never with the organization’s', () => {
    expect(operation('use-cases/user/find-access-profile')).toContain(
      'Membership.actingIn(here, workspaceId)',
    )
    expect(read(iam, 'src/support/iam.authority.ts')).toContain(
      'effectiveRoleOf(',
    )
  })

  it.each([
    [
      'role/role',
      'PERMISSION.console.role.create',
    ],
    [
      'member/member',
      'PERMISSION.console.member.remove',
    ],
    [
      'organization/organization',
      'PERMISSION.console.organization.delete',
    ],
    [
      'workspace/workspace',
      'PERMISSION.console.workspace.create',
    ],
  ])(
    'refuses it what belongs to the whole organization, in %s',
    (path, key) => {
      const source = read(api, `${CONSOLE}/${path}.controller.ts`)
      const guards = source
        .split('\n')
        .filter((line) => line.includes(`@ACL(${key}`))

      expect(guards.length).toBeGreaterThan(0)

      for (const guard of guards) {
        expect(guard).toContain(
          '{ organizationWide: true, requireOrganization: true }',
        )
      }
    },
  )

  it('answers that refusal with the domain’s own code', () => {
    expect(apiModulesOf(api)).toContain(
      'organizationWideRequiredError: organizationRequiredError,',
    )
  })

  it('requires an organization to read or change one', () => {
    const source = read(
      api,
      `${CONSOLE}/organization/organization.controller.ts`,
    )

    for (const key of [
      'read',
      'update',
      'delete',
    ]) {
      expect(source).toMatch(
        new RegExp(
          `@ACL\\(PERMISSION\\.console\\.organization\\.${key}, \\{[^}]*requireOrganization: true`,
          'u',
        ),
      )
    }
  })
})

describe('what the way in tells a stranger', () => {
  it('answers a locked account as a wrong password', () => {
    expect(read(iam, 'src/support/iam.exceptions.ts')).not.toContain(
      'sign_in_locked',
    )
    expect(read(iam, 'src/entities/user/user.entity.ts')).not.toContain(
      'signInLocked',
    )
  })

  it('never says whether the invited address already has an account', () => {
    const contract = read(
      contracts,
      'src/controllers/auth/iam/invitation/invitation.controller.contract.ts',
    )

    expect(contract).not.toMatch(/\baccount: /u)
    expect(read(iam, 'src/support/iam.exceptions.ts')).not.toContain(
      'account_details_required',
    )
  })

  it('opens no account for an address the provider did not verify, nor names it by the address', () => {
    const user = read(iam, 'src/entities/user/user.entity.ts')

    expect(user).toContain('throw new iamExceptions.providerEmailUnverified()')
    expect(user).toContain('toPersonName(')
  })

  it('stores no answer that carries the outcome of a sign-in', () => {
    const answers = Object.entries(api)
      .filter(([path]) =>
        /^src\/controllers\/auth\/.*\.controller\.ts$/u.test(path),
      )
      .flatMap(
        ([, source]) =>
          source.match(/@Header\('Cache-Control', 'no-store'\)/gu) ?? [],
      )

    expect(answers).toHaveLength(7)
  })
})

describe('an invitation', () => {
  it('is locked before it is accepted, so a renewal cannot cross it', () => {
    expect(operation('orchestrators/invitation/accept-invitation')).toContain(
      "getAcceptableInvitationUseCase.execute(input, { lock: 'update', reader })",
    )
  })

  it.each([
    'invite-member',
    'resend-invitation',
  ])('goes out in a person’s language, never a fixed one, on %s', (name) => {
    expect(operation(`orchestrators/invitation/${name}`)).not.toMatch(
      /['"]en['"]/u,
    )
  })
})

describe('the backoffice', () => {
  it('acts as the operator of the platform, or every one of its reads fails', () => {
    expect(
      read(iam, 'src/entities/permission/permission.constants.ts'),
    ).toMatch(
      /backoffice: \{\n\s+access: 'backoffice:app\.access',\n\s+clients: \[[^\]]*\],\n\s+operator: true,/u,
    )
  })
})

describe('the slug of an organization', () => {
  it('is checked against every organization, not only the ones the session reads', () => {
    expect(operation('use-cases/organization/update-organization')).toContain(
      'organizationRepository.exists({ reader: systemReader(),',
    )
  })
})

describe('the end of an access', () => {
  it.each([
    'console',
    'backoffice',
  ])(
    'ends the session the access token names when signing out of the %s',
    (audience) => {
      const source = read(
        api,
        `src/controllers/${audience}/iam/session/session.controller.ts`,
      )

      expect(source).toContain('await this.sessionSignOut.execute(')
      expect(read(api, 'src/oauth/session-sign-out.ts')).toContain(
        'access_token_session_id: sessionId,',
      )
      expect(apiModulesOf(api)).toContain('SessionSignOut,')
    },
  )

  it('ends the sessions of a removed member with the removal', () => {
    expect(operation('orchestrators/membership/remove-member')).toMatch(
      /@Transactional\(\)[\s\S]*revokeSessionsUseCase\.execute\(/u,
    )
  })

  it('closes a suspended organization to the sessions already open in it', () => {
    expect(operation('use-cases/user/find-access-profile')).toContain(
      "membership.organization?.status !== 'suspended'",
    )
  })

  it('gives suspending and reinstating a permission each', () => {
    const source = read(
      api,
      'src/controllers/backoffice/iam/organization/organization.controller.ts',
    )

    expect(source).toContain("path: 'organizations/:organization_id::suspend',")
    expect(source).toContain(
      "path: 'organizations/:organization_id::reinstate',",
    )
    expect(
      source.match(/@ACL\(PERMISSION\.backoffice\.organization\.suspend\)/gu),
    ).toHaveLength(2)
    expect(
      source.match(/@ACL\(PERMISSION\.backoffice\.organization\.reinstate\)/gu),
    ).toHaveLength(1)
  })
})
