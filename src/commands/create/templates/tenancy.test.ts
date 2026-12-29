import { describe, expect, it } from 'vitest'

import { type Features, featuresOf } from '../questions/features.js'
import { generateApiFiles } from './api.js'
import {
  generateContractFiles,
  iamPermissionCatalogueOf,
  routeContractPath,
} from './contract.js'
import { generateDatabaseFiles, iamTablesOf } from './database.js'
import { generateEventsFiles, iamEventCatalogueOf } from './events.js'
import { generateIamFiles } from './iam.js'
import { generateOAuthClientsFiles } from './oauth-clients.js'

const SCOPE = '@acme'
const NONE = {
  dependencies: {},
  devDependencies: {},
}

/** Everything the backend is written with for one answer, keyed by path. */
function backendOf(features: Features): Record<string, string> {
  const audiences = features.has('company')
    ? [
        'console',
        'backoffice',
      ]
    : [
        'customer',
        'backoffice',
      ]
  const locales = [
    'en',
    'pt-br',
  ] as const
  const contract = generateContractFiles({
    audiences,
    features,
    locales,
    project: 'acme',
    scope: SCOPE,
  })
  const packages = {
    'apps/api': {
      ...generateApiFiles({
        ...NONE,
        audiences,
        baseLocale: 'en',
        features,
        instance: 54_321,
        locales,
        name: 'api',
        project: 'acme',
        scope: SCOPE,
      }),
      ...contract.api,
    },
    'domains/iam': {
      ...generateIamFiles({
        ...NONE,
        features,
        scope: SCOPE,
      }),
      ...contract.domain,
    },
    'packages/database': generateDatabaseFiles({
      ...NONE,
      baseLocale: 'en',
      databaseName: 'acme',
      features,
      project: 'acme',
      scope: SCOPE,
    }),
    'packages/events': generateEventsFiles({
      ...NONE,
      features,
      project: 'acme',
      scope: SCOPE,
    }),
  }

  return Object.fromEntries(
    Object.entries(packages).flatMap(([directory, files]) =>
      Object.entries(files).map(([path, source]) => [
        `${directory}/${path}`,
        source,
      ]),
    ),
  )
}

/** The lines that still say `word`, without the ones a published library asks for. */
function leftovers(
  sources: Record<string, string>,
  word: RegExp,
  askedByLibraries: RegExp,
): string[] {
  return Object.entries(sources)
    .filter(([path]) => path.endsWith('.ts') || path.endsWith('.md'))
    .flatMap(([path, source]) =>
      source
        .split('\n')
        .filter((line) => word.test(line.replace(askedByLibraries, '')))
        .map((line) => `${path}: ${line.trim()}`),
    )
}

const USERS = featuresOf({
  tenancy: 'users',
})
const ORGANIZATIONS = featuresOf({
  tenancy: 'organizations',
})
const WORKSPACES = featuresOf({
  tenancy: 'workspaces',
})
const WORKSPACE_CHOICE = featuresOf({
  invite_scope: 'workspaces',
  tenancy: 'workspaces',
})

const users = backendOf(USERS)
const organizations = backendOf(ORGANIZATIONS)
const workspaces = backendOf(WORKSPACES)
const workspaceChoice = backendOf(WORKSPACE_CHOICE)

const SESSION_CONTRACT = `apps/api/${routeContractPath('console', 'session')}`
const INVITATION_CONTRACT = `apps/api/${routeContractPath('console', 'invitation')}`
// The repository's own packages are a workspace of pnpm, which is no workspace of a customer.
const REPOSITORY =
  'workspaceRoot|_workspaceId|workspace packages|each workspace'

describe('data of people alone', () => {
  it('ties the role to the person, once per audience, and keeps no company table', () => {
    const schema = users['packages/database/src/schema/iam.ts']

    expect(iamTablesOf(USERS)).toContain('iam_user_role')
    expect(iamTablesOf(USERS)).not.toContain('iam_membership')
    expect(iamTablesOf(USERS)).not.toContain('iam_organization')
    expect(iamTablesOf(USERS)).not.toContain('iam_workspace')
    expect(schema).toContain('.on(table.user_id, table.audience)')
  })

  it('answers the access profile with no organization', () => {
    expect(
      users[
        'domains/iam/src/use-cases/user/find-access-profile/find-access-profile.use-case.ts'
      ],
    ).toContain('organization_id: null,')
  })

  it('writes no file, line or word of a company, except what the libraries ask for', () => {
    const asked = new RegExp(
      `organization_id: (?:null|z\\.null\\(\\)|OPERATOR_ROLE_ID|operatorRole\\.role_id)|organization_id\\)\\.toBeNull|refused_organization_ids|findOrganizationTeam|findWorkspaceTeam|${REPOSITORY}|names the organization a request`,
      'gu',
    )

    expect(
      Object.keys(users).filter((path) =>
        /organization|workspace|membership|console/u.test(path),
      ),
    ).toEqual([])
    expect(
      leftovers(users, /organi[sz]ation|workspace|membership/iu, asked),
    ).toEqual([])
  })

  it('says whom each client serves by the audience of the role', () => {
    const registryOf = (features: Features) =>
      Object.values(
        generateOAuthClientsFiles({
          ...NONE,
          baseLocale: 'en',
          clients: [
            {
              callbackPath: '/callback',
              name: 'backoffice',
              organizationKind: 'platform',
              signInLayout: 'split',
            },
          ],
          features,
          locales: [
            'en',
          ],
          scope: SCOPE,
        }),
      ).join('\n')

    expect(registryOf(USERS)).toContain("roleAudience: 'platform'")
    expect(registryOf(USERS)).not.toContain('organizationKind')
    expect(registryOf(ORGANIZATIONS)).toContain("organizationKind: 'platform'")
    expect(registryOf(ORGANIZATIONS)).not.toContain('roleAudience')
  })

  it('declares no permission and no event of a company', () => {
    const names = [
      ...iamPermissionCatalogueOf(USERS).map(({ key }) => key),
      ...iamEventCatalogueOf(USERS).map(({ constant }) => constant),
    ]

    expect(
      names.filter((name) =>
        /organization|workspace|membership|console/iu.test(name),
      ),
    ).toEqual([])
  })
})

describe('data of organizations', () => {
  it('writes no file, line or word of a workspace, except what the libraries ask for', () => {
    expect(
      Object.keys(organizations).filter((path) => path.includes('workspace')),
    ).toEqual([])
    expect(
      leftovers(
        organizations,
        /workspace/iu,
        new RegExp(`findWorkspaceTeam|${REPOSITORY}`, 'gu'),
      ),
    ).toEqual([])
    expect(iamTablesOf(ORGANIZATIONS)).not.toContain('iam_workspace')
  })

  it('switches the organization alone', () => {
    expect(organizations[SESSION_CONTRACT]).toContain("path: 'session:switch',")
    expect(organizations[SESSION_CONTRACT]).not.toContain('switchWorkspace')
  })

  it('is what Enter answers', () => {
    expect([
      ...featuresOf({}),
    ]).toEqual([
      ...ORGANIZATIONS,
    ])
  })
})

describe('data of organizations with workspaces', () => {
  it('keeps the workspace, and switches it apart from the organization', () => {
    expect(iamTablesOf(WORKSPACES)).toContain('iam_workspace')
    expect(workspaces[SESSION_CONTRACT]).toContain("path: 'session:switch',")
    expect(workspaces[SESSION_CONTRACT]).toContain(
      "path: 'session:switch-workspace',",
    )
    expect(
      iamPermissionCatalogueOf(WORKSPACES).map(({ key }) => key),
    ).toContain('console:session.switch_workspace')
  })

  it('asks for the workspace in the invitation only when that was the answer', () => {
    const body = (sources: Record<string, string>) =>
      sources[INVITATION_CONTRACT]?.match(
        /export const createInvitationBody[\s\S]*?\.strict\(\)/u,
      )?.[0] ?? ''

    expect(body(workspaces)).toContain('role_id')
    expect(body(workspaces)).not.toContain('workspace_id')
    expect(body(workspaceChoice)).toContain('workspace_id')
  })
})

describe('one permission per action', () => {
  it('suspends and reinstates with a key each, and writes roles with two', () => {
    const keys = iamPermissionCatalogueOf(ORGANIZATIONS).map(({ key }) => key)

    expect(keys).toEqual(
      expect.arrayContaining([
        'backoffice:organization.reinstate',
        'backoffice:organization.suspend',
        'console:role.create',
        'console:role.update',
      ]),
    )
    expect(keys).not.toContain('console:role.write')
    expect(new Set(keys).size).toBe(keys.length)
  })
})
