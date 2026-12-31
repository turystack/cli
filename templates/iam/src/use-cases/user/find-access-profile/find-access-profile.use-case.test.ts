// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { Role, type RoleKind } from '@/entities/role/index.js'
import { mockMembership } from '@/entities/membership/index.js'
import { mockSession } from '@/entities/session/index.js'
import { mockUser, mockUserContacts, type User } from '@/entities/user/index.js'
import { FindAccessProfileUseCase } from '@/use-cases/user/find-access-profile/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import type { Repository } from '@turystack/nestjs-database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import { CreateMembershipUseCase } from '@/use-cases/membership/create-membership/index.js'
import { CreateOrganizationUseCase } from '@/use-cases/organization/create-organization/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:if !account_form
import { mockUserSocialIdentityProfile } from '@/entities/user-social-identity/index.js'
// turystack:end
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
import { CreateWorkspaceUseCase } from '@/use-cases/workspace/create-workspace/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'

const SYSTEM = {
  reader: systemReader(),
}


vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: () => ({
    organizationKind: 'customer',
  }),
}))

const NOW = new Date('2026-09-07T09:41:00.000Z')
const USER_ID: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const OTHER_ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzr5'
const WORKSPACE_ID: PrefixedId<'wks'> = 'wks_00UTbSMpU02srEHfnQGZV8ds'
const SESSION_ID: PrefixedId<'ses'> = 'ses_00UTbTz3Q02vbMIZo4Vbukdc'

const BACKOFFICE_ACCESS = 'backoffice:app.access'
const CONSOLE_ACCESS = 'console:app.access'

function role(
  name: string,
  keys: string[],
  kind: RoleKind = 'environment',
) {
  const roleId: PrefixedId<'rol'> = `rol_${name.padEnd(24, '0')}`

  return {
    kind,
    name,
    role_id: roleId,
    role_permissions: keys.map((key) => ({
      permission: {
        key,
      },
    })),
  }
}

const owner = role('Owner', [
  'console:member.invite',
])

const viewer = role('Viewer', [
  'console:profile.read',
  'console:profile.update',
  'console:workspace.read',
])

const organizationWide = Object.assign(mockMembership(), {
  role: owner,
})

const workspaceOnly = Object.assign(
  mockMembership({
    membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpS5',
    role_id: viewer.role_id,
    workspace_id: WORKSPACE_ID,
  }),
  {
    role: viewer,
  },
)

function resolveProfile(person: unknown) {
  const userRepository = fakeRepository<'iam_user'>({
    findFirst: person,
  })

  return {
    resolveProfile: new FindAccessProfileUseCase(userRepository, fixedClock(NOW)),
    userRepository,
  }
}

function personWith(
  memberships: object[],
  sessions: unknown[] = [],
  status: 'active' | 'suspended' = 'active',
) {
  return Object.assign(mockUser(), {
    memberships: memberships.map((membership) =>
      Object.assign(membership, {
        organization: {
          status,
        },
      }),
    ),
    sessions,
  })
}

describe('FindAccessProfileUseCase', () => {
  it('answers nobody for an id with no account', async () => {
    const { resolveProfile: resolver } = resolveProfile(undefined)

    await expect(resolver.resolveProfile(USER_ID)).resolves.toBeNull()
  })

  it('closes a suspended organization, and the app it opened, to a session already open in it', async () => {
    const { resolveProfile: resolver } = resolveProfile(
      personWith(
        [
          organizationWide,
        ],
        [
          mockSession({
            expires_at: new Date(NOW.getTime() + 60_000),
            organization_id: ORGANIZATION_ID,
          }),
        ],
        'suspended',
      ),
    )

    const profile = await resolver.resolveProfile(USER_ID, undefined, SESSION_ID)

    expect(profile?.organization_id).toBeNull()
    expect(profile?.organization_role).toBeUndefined()
    expect(profile?.permission_ids).not.toContain(CONSOLE_ACCESS)
  })

  it.each([
    [
      'only the backoffice to who is on the platform’s team alone',
      [
        'platform',
      ],
      [
        BACKOFFICE_ACCESS,
      ],
    ],
    [
      'only the console to who belongs to customers alone',
      [
        'environment',
        'organization',
      ],
      [
        CONSOLE_ACCESS,
      ],
    ],
    [
      'both apps to who holds a role of each kind',
      [
        'platform',
        'environment',
      ],
      [
        BACKOFFICE_ACCESS,
        CONSOLE_ACCESS,
      ],
    ],
    [
      'no app to who belongs to no organization',
      [],
      [],
    ],
  ] as const)('opens %s', async (_case, kinds, opened) => {
    const { resolveProfile: resolver } = resolveProfile(
      personWith(
        kinds.map((kind) =>
          Object.assign(mockMembership(), {
            role: role('Any', [], kind),
          }),
        ),
      ),
    )

    const profile = await resolver.resolveProfile(USER_ID)

    expect(
      profile?.permission_ids?.filter((key) => key.endsWith(':app.access')),
    ).toEqual(opened)
  })

  it('scopes a token with no session to the organization-wide membership, its role and no key of its own', async () => {
    const { resolveProfile: resolver, userRepository } = resolveProfile(
      personWith([
        organizationWide,
      ]),
    )

    const profile = await resolver.resolveProfile(USER_ID)
    const [query] = vi.mocked(userRepository.findFirst).mock.calls[0] ?? []

    expect(profile).toEqual({
      organization_id: ORGANIZATION_ID,
      organization_role: {
        name: 'Owner',
        permission_ids: [
          'console:member.invite',
        ],
        role_id: organizationWide.role_id,
      },
      permission_ids: [
        CONSOLE_ACCESS,
      ],
      user_id: USER_ID,
      workspace_id: null,
    })
    expect(readQuery(query).where).toEqual({
      eq: [
        'user_id',
        USER_ID,
      ],
    })
    expect(
      readQuery(
        (
          query as {
            with: {
              sessions: unknown
            }
          }
        ).with.sessions,
      ).where,
    ).toEqual({
      never: true,
    })
  })

  it('gives a workspace-only member that workspace’s role and only its own-profile keys', async () => {
    const { resolveProfile: resolver } = resolveProfile(
      personWith([
        workspaceOnly,
      ]),
    )

    const profile = await resolver.resolveProfile(USER_ID, WORKSPACE_ID)

    expect(profile).toEqual({
      organization_id: ORGANIZATION_ID,
      permission_ids: [
        CONSOLE_ACCESS,
        'console:profile.read',
        'console:profile.update',
      ],
      user_id: USER_ID,
      workspace_id: WORKSPACE_ID,
      workspace_ids: [
        WORKSPACE_ID,
      ],
      workspace_role: {
        name: 'Viewer',
        permission_ids: [
          'console:profile.read',
          'console:profile.update',
          'console:workspace.read',
        ],
        role_id: viewer.role_id,
        workspace_id: WORKSPACE_ID,
      },
    })
  })

  it('falls back to the first active membership when none covers the organization or the workspace asked', async () => {
    const { resolveProfile: resolver } = resolveProfile(
      personWith([
        workspaceOnly,
      ]),
    )

    const profile = await resolver.resolveProfile(USER_ID)

    expect(profile).toEqual({
      organization_id: ORGANIZATION_ID,
      permission_ids: [
        CONSOLE_ACCESS,
        'console:profile.read',
        'console:profile.update',
      ],
      user_id: USER_ID,
      workspace_id: null,
      workspace_ids: [
        WORKSPACE_ID,
      ],
    })
  })

  it('leaves suspended memberships out, and with none active answers no organization and the person’s own account', async () => {
    const suspended = Object.assign(
      mockMembership({
        status: 'suspended',
      }),
      {
        role: owner,
      },
    )
    const { resolveProfile: resolver } = resolveProfile(
      personWith([
        suspended,
      ]),
    )

    const profile = await resolver.resolveProfile(USER_ID, WORKSPACE_ID)

    expect(profile).toEqual({
      organization_id: null,
      permission_ids: Role.ownAccountKeys('organization'),
      user_id: USER_ID,
      workspace_id: null,
    })
    expect(profile?.permission_ids).toEqual(
      expect.arrayContaining([
// turystack:if open_sign_up
        'console:organization.create',
// turystack:else
        'console:organization.list',
// turystack:end
        'console:profile.read',
      ]),
    )
    expect(profile?.permission_ids).not.toContain('console:member.invite')
  })

  it('acts with the workspace’s role, never the organization’s, in a session of a workspace the person was granted, and names it', async () => {
    const session = mockSession({
      workspace_id: WORKSPACE_ID,
    })
    const elsewhere = Object.assign(
      mockMembership({
        organization_id: OTHER_ORGANIZATION_ID,
      }),
      {
        role: owner,
      },
    )
    const { resolveProfile: resolver, userRepository } = resolveProfile(
      personWith(
        [
          elsewhere,
          organizationWide,
          workspaceOnly,
        ],
        [
          session,
        ],
      ),
    )

    const profile = await resolver.resolveProfile(
      USER_ID,
      undefined,
      SESSION_ID,
    )
    const [query] = vi.mocked(userRepository.findFirst).mock.calls[0] ?? []

    expect(profile).toEqual({
      client: session.client,
      organization_id: ORGANIZATION_ID,
      permission_ids: [
        CONSOLE_ACCESS,
        'console:profile.read',
        'console:profile.update',
      ],
      session_id: SESSION_ID,
      user_id: USER_ID,
      workspace_id: WORKSPACE_ID,
      workspace_ids: [
        WORKSPACE_ID,
      ],
      workspace_role: expect.objectContaining({
        name: 'Viewer',
        workspace_id: WORKSPACE_ID,
      }),
    })
    expect(
      readQuery(
        (
          query as {
            with: {
              sessions: unknown
            }
          }
        ).with.sessions,
      ).where,
    ).toEqual({
      eq: [
        'session_id',
        SESSION_ID,
      ],
    })
  })

  it('acts with the role that covers the whole organization in a workspace the person holds no membership of', async () => {
    const { resolveProfile: resolver } = resolveProfile(
      personWith(
        [
          organizationWide,
        ],
        [
          mockSession({
            workspace_id: WORKSPACE_ID,
          }),
        ],
      ),
    )
    const held = {
      name: 'Owner',
      permission_ids: [
        'console:member.invite',
      ],
      role_id: organizationWide.role_id,
    }

    await expect(
      resolver.resolveProfile(USER_ID, undefined, SESSION_ID),
    ).resolves.toEqual({
      client: mockSession().client,
      organization_id: ORGANIZATION_ID,
      organization_role: held,
      permission_ids: [
        CONSOLE_ACCESS,
      ],
      session_id: SESSION_ID,
      user_id: USER_ID,
      workspace_id: WORKSPACE_ID,
      workspace_ids: [],
      workspace_role: {
        ...held,
        workspace_id: WORKSPACE_ID,
      },
    })
  })

  it('bounds who was granted only some workspaces to them, with no role, in a session of the whole organization', async () => {
    const { resolveProfile: resolver } = resolveProfile(
      personWith(
        [
          workspaceOnly,
        ],
        [
          mockSession(),
        ],
      ),
    )
    const profile = await resolver.resolveProfile(
      USER_ID,
      undefined,
      SESSION_ID,
    )

    expect(profile).toMatchObject({
      workspace_id: null,
      workspace_ids: [
        WORKSPACE_ID,
      ],
    })
    expect(profile).not.toHaveProperty('organization_role')
    expect(profile).not.toHaveProperty('workspace_role')
  })

  it('gives who lost the organization of the session no organization, the app their other one opens and the keys of their own account', async () => {
    const { resolveProfile: resolver } = resolveProfile(
      personWith(
        [
          Object.assign(
            mockMembership({
              organization_id: OTHER_ORGANIZATION_ID,
            }),
            {
              role: viewer,
            },
          ),
        ],
        [
          mockSession(),
        ],
      ),
    )

    await expect(
      resolver.resolveProfile(USER_ID, undefined, SESSION_ID),
    ).resolves.toEqual({
      client: mockSession().client,
      organization_id: null,
      permission_ids: [
        CONSOLE_ACCESS,
        ...Role.ownAccountKeys('organization'),
      ],
      session_id: SESSION_ID,
      user_id: USER_ID,
      workspace_id: null,
    })
  })

  it.each([
    [
      'a session that is not the person’s',
      [],
    ],
    [
      'a revoked session',
      [
        mockSession({
          revoke_reason: 'sign_out',
          revoked_at: new Date('2026-09-07T09:00:00.000Z'),
          status: 'revoked',
        }),
      ],
    ],
    [
      'an expired session',
      [
        mockSession({
          expires_at: NOW,
        }),
      ],
    ],
  ])('answers nobody for %s', async (_case, sessions) => {
    const { resolveProfile: resolver } = resolveProfile(
      personWith(
        [
          organizationWide,
        ],
        sessions,
      ),
    )

    await expect(
      resolver.resolveProfile(USER_ID, undefined, SESSION_ID),
    ).resolves.toBeNull()
  })

  it('describes a membership whose role is gone with no name and no keys', async () => {
    const { resolveProfile: resolver } = resolveProfile(
      personWith([
        Object.assign(mockMembership(), {
          role: null,
        }),
      ]),
    )

    const profile = await resolver.resolveProfile(USER_ID)

    expect(profile?.organization_role).toEqual({
      name: '',
      permission_ids: [],
      role_id: organizationWide.role_id,
    })
  })
})

describe('FindAccessProfileUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CreateMembershipUseCase,
      CreateOrganizationUseCase,
      CreateWorkspaceUseCase,
      GetShippedRoleUseCase,
      CreateUserUseCase,
      FindAccessProfileUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let resolveProfile: FindAccessProfileUseCase
  let sessionRepository: Repository<'iam_session'>
  let ana: User
  let organizationId: PrefixedId<'org'>


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    resolveProfile = database.get(FindAccessProfileUseCase)
    sessionRepository = database.repository('iam_session')

    ana = await database.get(CreateUserUseCase).execute({
      ...mockUserContacts('ana@acme.test'),
      locale: 'en',
// turystack:if account_form
      name: 'Ana Ribeiro',
// turystack:if sign_in_password
      password: 'Sup3rSecret!23',
// turystack:end
// turystack:else
      social_identity: mockUserSocialIdentityProfile('ana@acme.test'),
// turystack:end
    }, SYSTEM)

    const organization = await database.get(CreateOrganizationUseCase).execute({
      name: 'Acme Viagens',
    }, SYSTEM)
    const owner = await database.get(GetShippedRoleUseCase).execute({
      key: 'owner',
    }, SYSTEM)

    await database.get(CreateWorkspaceUseCase).execute({
      is_default: true,
      name: organization.name,
      organization_id: organization.organization_id,
    }, SYSTEM)
    await database.get(CreateMembershipUseCase).execute({
      organization_id: organization.organization_id,
      role_id: owner.role_id,
      user_id: ana.user_id,
    }, SYSTEM)

    const [membership] = await database.repository('iam_membership')
      .findMany({ ...SYSTEM,
        where: (fields, { eq }) => eq(fields.user_id, ana.user_id),
      })

    organizationId = membership?.organization_id ?? ''
  })

  function openSession(overrides: Parameters<Repository<'iam_session'>['insert']>[0] | object = {}) {
    return sessionRepository.insert({
      client: 'console',
      expires_at: new Date('2100-01-01T00:00:00.000Z'),
      method: '__SESSION_METHOD__',
      organization_id: organizationId,
      refresh_token_hash: `refresh-${Math.random()}`,
      user_id: ana.user_id,
      ...overrides,
    }, SYSTEM)
  }

  databaseTest('scopes a live session to its organization, with the owner’s keys, and names it', async () => {
    const session = await openSession()

    const profile = await resolveProfile.resolveProfile(
      ana.user_id,
      undefined,
      session.session_id,
    )

    expect(profile).toMatchObject({
      organization_id: organizationId,
      session_id: session.session_id,
      user_id: ana.user_id,
    })
    expect(profile?.organization_role?.permission_ids).toContain(
      'console:member.invite',
    )
    expect(profile?.permission_ids).toEqual([
      CONSOLE_ACCESS,
    ])
  })

  databaseTest('closes every app to who lost their only organization', async () => {
    const session = await openSession()
    const [held] = await database.repository('iam_membership').findMany({ ...SYSTEM,
      where: (fields, { eq }) => eq(fields.user_id, ana.user_id),
    })

    await database
      .repository('iam_membership')
      .softDeleteById(held?.membership_id ?? '', SYSTEM)

    const profile = await resolveProfile.resolveProfile(
      ana.user_id,
      undefined,
      session.session_id,
    )

    expect(profile?.organization_id).toBeNull()
    expect(profile?.organization_role).toBeUndefined()
    expect(profile?.permission_ids?.toSorted()).toEqual(
      Role.ownAccountKeys('organization').toSorted(),
    )
  })

  databaseTest('answers nobody for a revoked session', async () => {
    const session = await openSession({
      revoke_reason: 'sign_out',
      revoked_at: new Date('2026-09-07T09:41:33.000Z'),
      status: 'revoked',
    })

    await expect(
      resolveProfile.resolveProfile(ana.user_id, undefined, session.session_id),
    ).resolves.toBeNull()
  })

  databaseTest('answers nobody for an expired session', async () => {
    const session = await openSession({
      expires_at: new Date('2000-01-01T00:00:00.000Z'),
    })

    await expect(
      resolveProfile.resolveProfile(ana.user_id, undefined, session.session_id),
    ).resolves.toBeNull()
  })

  databaseTest('answers nobody for a session of another person', async () => {
    const bia = await database.get(CreateUserUseCase).execute({
      ...mockUserContacts('bia@acme.test'),
      locale: 'en',
// turystack:if account_form
      name: 'Bia Souza',
// turystack:if sign_in_password
      password: 'Sup3rSecret!23',
// turystack:end
// turystack:else
      social_identity: mockUserSocialIdentityProfile('bia@acme.test', 'Bia Souza'),
// turystack:end
    }, SYSTEM)
    const session = await openSession({
      organization_id: null,
      user_id: bia.user_id,
    })

    await expect(
      resolveProfile.resolveProfile(ana.user_id, undefined, session.session_id),
    ).resolves.toBeNull()
  })

  databaseTest('scopes a token with no session to the organization the person owns', async () => {
    const profile = await resolveProfile.resolveProfile(ana.user_id)

    expect(profile?.organization_id).toBe(organizationId)
    expect(profile?.session_id).toBeUndefined()
  })
})
