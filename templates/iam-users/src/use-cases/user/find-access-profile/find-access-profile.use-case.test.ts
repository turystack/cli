import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fixedClock } from '@turystack/nestjs-context/testing'
import type { Repository } from '@turystack/nestjs-database'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'

import { SeedIam } from '@/support/iam.seed.js'

import { iamTables } from '@/database.tables.js'
import { mockSession } from '@/entities/session/index.js'
import { mockUser, mockUserContacts, type User } from '@/entities/user/index.js'
import { mockUserRole } from '@/entities/user-role/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:if !account_form
import { mockUserSocialIdentityProfile } from '@/entities/user-social-identity/index.js'
// turystack:end
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
import { CreateUserRoleUseCase } from '@/use-cases/user-role/create-user-role/index.js'
import { FindAccessProfileUseCase } from '@/use-cases/user/find-access-profile/index.js'

const SYSTEM = {
  reader: systemReader(),
}

vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: (client: 'backoffice' | 'customer') => ({
    roleAudience: client === 'backoffice' ? 'platform' : 'customer',
  }),
}))

const NOW = new Date('2026-09-07T09:41:00.000Z')
const USER_ID: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const SESSION_ID: PrefixedId<'ses'> = 'ses_00UTbTz3Q02vbMIZo4Vbukdc'

const BACKOFFICE_ACCESS = 'backoffice:app.access'
const CUSTOMER_ACCESS = 'customer:app.access'

function holding(audience: 'customer' | 'platform', ...keys: string[]) {
  return Object.assign(
    mockUserRole({
      audience,
    }),
    {
      role: {
        role_permissions: keys.map((key) => ({
          permission: {
            key,
          },
        })),
      },
    },
  )
}

const AS_CUSTOMER = holding('customer', 'customer:profile.read')
const ON_THE_TEAM = holding('platform', 'backoffice:member.invite')

function resolveProfile(person: unknown) {
  const userRepository = fakeRepository<'iam_user'>({
    findFirst: person,
  })

  return {
    resolveProfile: new FindAccessProfileUseCase(userRepository, fixedClock(NOW)),
    userRepository,
  }
}

function personWith(userRoles: unknown[], sessions: unknown[] = []) {
  return Object.assign(mockUser(), {
    sessions,
    user_roles: userRoles,
  })
}

function liveSession(client: 'backoffice' | 'customer') {
  return mockSession({
    client,
    expires_at: new Date(NOW.getTime() + 60_000),
  })
}

describe('FindAccessProfileUseCase', () => {
  it('answers nobody for an id with no account', async () => {
    const { resolveProfile: resolver } = resolveProfile(undefined)

    await expect(resolver.resolveProfile(USER_ID)).resolves.toBeNull()
  })

  it('answers nobody for what is not the id of a person, reading nothing', async () => {
    const { resolveProfile: resolver, userRepository } = resolveProfile(undefined)

    await expect(resolver.resolveProfile('someone')).resolves.toBeNull()
    expect(userRepository.findFirst).not.toHaveBeenCalled()
  })

  it('gives a token with no session the person’s keys as a customer, never the team’s', async () => {
    const { resolveProfile: resolver, userRepository } = resolveProfile(
      personWith([
        ON_THE_TEAM,
        AS_CUSTOMER,
      ]),
    )

    const profile = await resolver.resolveProfile(USER_ID)
    const [query] = vi.mocked(userRepository.findFirst).mock.calls[0] ?? []

    expect(profile).toEqual({
      organization_id: null,
      permission_ids: [
        BACKOFFICE_ACCESS,
        CUSTOMER_ACCESS,
        'customer:profile.read',
      ],
      user_id: USER_ID,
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

  it.each([
    [
      'customer',
      'customer:profile.read',
    ],
    [
      'backoffice',
      'backoffice:member.invite',
    ],
  ] as const)('gives a session on %s the keys of the role held there alone', async (client, key) => {
    const { resolveProfile: resolver } = resolveProfile(
      personWith(
        [
          ON_THE_TEAM,
          AS_CUSTOMER,
        ],
        [
          liveSession(client),
        ],
      ),
    )

    await expect(
      resolver.resolveProfile(USER_ID, undefined, SESSION_ID),
    ).resolves.toEqual({
      client,
      organization_id: null,
      permission_ids: [
        BACKOFFICE_ACCESS,
        CUSTOMER_ACCESS,
        key,
      ],
      session_id: SESSION_ID,
      user_id: USER_ID,
    })
  })

  it('gives who holds no role where they signed in no key there, nor its access', async () => {
    const { resolveProfile: resolver } = resolveProfile(
      personWith(
        [
          AS_CUSTOMER,
        ],
        [
          liveSession('backoffice'),
        ],
      ),
    )

    const profile = await resolver.resolveProfile(USER_ID, undefined, SESSION_ID)

    expect(profile?.permission_ids).toEqual([
      CUSTOMER_ACCESS,
    ])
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
          AS_CUSTOMER,
        ],
        sessions,
      ),
    )

    await expect(
      resolver.resolveProfile(USER_ID, undefined, SESSION_ID),
    ).resolves.toBeNull()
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
      FindAccessProfileUseCase,
      CreateUserRoleUseCase,
      CreateUserUseCase,
      GetShippedRoleUseCase,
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
    await database.get(CreateUserRoleUseCase).execute({
      role: await database.get(GetShippedRoleUseCase).execute({
        key: 'customer',
      }, SYSTEM),
      user_id: ana.user_id,
    }, SYSTEM)
  })

  function openSession(overrides: Parameters<Repository<'iam_session'>['insert']>[0] | object = {}) {
    return sessionRepository.insert(
      {
        client: 'customer',
        expires_at: new Date('2100-01-01T00:00:00.000Z'),
        method: '__SESSION_METHOD__',
        refresh_token_hash: `refresh-${Math.random()}`,
        user_id: ana.user_id,
        ...overrides,
      },
      SYSTEM,
    )
  }

  async function joinTheTeam(userId: PrefixedId<'usr'>) {
    const operator = await database.get(GetShippedRoleUseCase).execute(
      {
        key: 'operator',
      },
      SYSTEM,
    )

    return database.get(CreateUserRoleUseCase).execute(
      {
        role: operator,
        user_id: userId,
      },
      SYSTEM,
    )
  }

  databaseTest('gives each live session the keys of the application it is on', async () => {
    await joinTheTeam(ana.user_id)

    const onTheProduct = await openSession()
    const onTheBackoffice = await openSession({
      client: 'backoffice',
    })
    const customer = await resolveProfile.resolveProfile(
      ana.user_id,
      undefined,
      onTheProduct.session_id,
    )
    const team = await resolveProfile.resolveProfile(
      ana.user_id,
      undefined,
      onTheBackoffice.session_id,
    )

    expect(customer).toMatchObject({
      organization_id: null,
      session_id: onTheProduct.session_id,
      user_id: ana.user_id,
    })
    expect(customer?.permission_ids).toContain('customer:profile.read')
    expect(customer?.permission_ids).not.toContain('backoffice:member.invite')
    expect(team?.permission_ids).toContain('backoffice:member.invite')
    expect(team?.permission_ids).not.toContain('customer:profile.read')
  })

  databaseTest('leaves who was taken off the team with no key on the backoffice, nor its access', async () => {
    const held = await joinTheTeam(ana.user_id)
    const session = await openSession({
      client: 'backoffice',
    })

    await database
      .repository('iam_user_role')
      .softDeleteById(held.user_role_id, SYSTEM)

    const profile = await resolveProfile.resolveProfile(
      ana.user_id,
      undefined,
      session.session_id,
    )

    expect(profile?.permission_ids).toEqual([
      CUSTOMER_ACCESS,
    ])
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

  databaseTest('answers nobody for a session of another person', async () => {
    const bia = await database.get(CreateUserUseCase).execute(
      {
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
      },
      SYSTEM,
    )
    const session = await openSession({
      user_id: bia.user_id,
    })

    await expect(
      resolveProfile.resolveProfile(ana.user_id, undefined, session.session_id),
    ).resolves.toBeNull()
  })
})
