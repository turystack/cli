import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'

import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'

import { iamTables } from '@/database.tables.js'
import { mockUser, mockUserContacts, type User } from '@/entities/user/index.js'
import { mockUserRole } from '@/entities/user-role/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:if sign_in_social
import {
  mockUserSocialIdentity,
// turystack:if !account_form
  mockUserSocialIdentityProfile,
// turystack:end
} from '@/entities/user-social-identity/index.js'
// turystack:end
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
import { CreateUserRoleUseCase } from '@/use-cases/user-role/create-user-role/index.js'
import { GetUserProfileUseCase } from '@/use-cases/user/get-user-profile/index.js'

const SYSTEM = {
  reader: systemReader(),
}

vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: (client: string) => ({
    roleAudience: client === 'backoffice' ? 'platform' : 'customer',
  }),
}))

const USER_ID: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'

const customer = {
  key: 'customer',
  name: 'Customer',
  role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
  role_permissions: [
    {
      permission: {
        key: 'customer:profile.read',
      },
    },
    {
      permission: null,
    },
  ],
}

function getProfile(userRoles: unknown[]) {
  const userRepository = fakeRepository<'iam_user'>({
    findByIdOrThrow: Object.assign(
      mockUser({
// turystack:if email
        email_verified_at: new Date('2026-09-02T10:00:00.000Z'),
// turystack:end
      }),
      {
// turystack:if sign_in_social
        social_identities: [
          mockUserSocialIdentity(),
        ],
// turystack:end
        user_roles: userRoles,
      },
    ),
  })

  return {
    getProfile: new GetUserProfileUseCase(userRepository),
    userRepository,
  }
}

describe('GetUserProfileUseCase', () => {
  it('describes the person, the role they hold where they ask from and its keys', async () => {
    const { getProfile: get, userRepository } = getProfile([
      Object.assign(
        mockUserRole({
          audience: 'customer',
        }),
        {
          role: customer,
        },
      ),
    ])

    const profile = await get.execute(
      {
        audience: 'customer',
        user_id: USER_ID,
      },
      SYSTEM,
    )

    expect(profile).toEqual({
      permissions: [
        'customer:profile.read',
      ],
      role: {
        key: 'customer',
        name: 'Customer',
        role_id: customer.role_id,
      },
      user: {
        avatar_url: null,
// turystack:if email
        email: 'ana@acme.test',
        email_verified: true,
// turystack:end
// turystack:if sign_in_password
        has_password: false,
// turystack:end
        locale: 'en',
        name: 'Ana Ribeiro',
// turystack:if phone_required
        phone: '+5511998877665',
// turystack:end
// turystack:if phone && !phone_required
        phone: null,
// turystack:end
// turystack:if phone
        phone_verified: false,
// turystack:end
// turystack:if sign_in_social
        social_identities: [
          {
            can: {
              unlink: expect.any(Object),
            },
            created_at: new Date('2026-09-03T11:02:47.000Z'),
            provider: '__SOCIAL_PROVIDER__',
            provider_email: 'ana@acme.test',
            user_social_identity_id: 'usi_00UTbTGAT02vptbQdLyYx7M8',
          },
        ],
// turystack:end
        time_zone: 'UTC',
        user_id: USER_ID,
      },
    })

    const [id, , query] = vi.mocked(userRepository.findByIdOrThrow).mock.calls[0] ?? []
    const relations = (
      query as {
        with: {
          user_roles: unknown
        }
      }
    ).with

    expect(id).toBe(USER_ID)
    expect(readQuery(relations.user_roles).where).toEqual({
      eq: [
        'audience',
        'customer',
      ],
    })
  })

  it('describes a person who holds no role there with no key', async () => {
    const { getProfile: get } = getProfile([])

    const profile = await get.execute(
      {
        audience: 'platform',
        user_id: USER_ID,
      },
      SYSTEM,
    )

    expect(profile).toMatchObject({
      permissions: [],
      role: null,
    })
  })

  it('refuses an id with no account as a user not found', async () => {
    const userRepository = fakeRepository<'iam_user'>({
      findByIdOrThrow: vi.fn(async (_id: unknown, notFound: () => Error) => {
        throw notFound()
      }),
    })

    await expect(
      new GetUserProfileUseCase(userRepository).execute(
        {
          audience: 'customer',
          user_id: 'usr_00UTbTGAj02vptbQdLyYx7QF',
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.userNotFound)
  })
})

describe('GetUserProfileUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetUserProfileUseCase,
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
  let getProfile: GetUserProfileUseCase
  let ana: User

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getProfile = database.get(GetUserProfileUseCase)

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

  databaseTest('reads the role of the application asking, and only it', async () => {
    await joinTheTeam(ana.user_id)

    const onTheProduct = await getProfile.execute(
      {
        audience: 'customer',
        user_id: ana.user_id,
      },
      SYSTEM,
    )
    const onTheBackoffice = await getProfile.execute(
      {
        audience: 'platform',
        user_id: ana.user_id,
      },
      SYSTEM,
    )

    expect(onTheProduct).toMatchObject({
      role: {
        key: 'customer',
      },
      user: {
        ...mockUserContacts('ana@acme.test'),
// turystack:if sign_in_password
        has_password: true,
// turystack:end
      },
    })
    expect(onTheProduct.permissions).toContain('customer:profile.read')
    expect(onTheBackoffice.role?.key).toBe('operator')
    expect(onTheBackoffice.permissions).toContain('backoffice:member.invite')
    expect(onTheBackoffice.permissions).not.toContain('customer:profile.read')
  })

// turystack:if sign_in_social
  databaseTest('reads the providers linked to the person, the first one first, and to nobody else', async () => {
    const bia = await database.repository('iam_user').insert({
      ...mockUserContacts('bia@acme.test'),
      name: 'Bia Souza',
    }, SYSTEM)
    const linkOf = (userId: PrefixedId<'usr'>, subject: string, createdAt: string) =>
      database.repository('iam_user_social_identity').insert({
        created_at: new Date(createdAt),
        provider: '__SOCIAL_PROVIDER__',
        provider_email: `${subject}@acme.test`,
        provider_user_id: subject,
        user_id: userId,
      }, SYSTEM)

    await linkOf(ana.user_id, 'second', '2020-02-02T00:00:00.000Z')
    await linkOf(ana.user_id, 'first', '2020-01-01T00:00:00.000Z')
    await linkOf(bia.user_id, 'hers', '2020-01-01T00:00:00.000Z')

    const profile = await getProfile.execute({
      audience: 'customer',
      user_id: ana.user_id,
    }, SYSTEM)

    expect(profile.user.social_identities.slice(0, 2)).toEqual([
      expect.objectContaining({
        can: {
          unlink: {
            allowed: true,
            reason: null,
          },
        },
        provider_email: 'first@acme.test',
      }),
      expect.objectContaining({
        provider_email: 'second@acme.test',
      }),
    ])
    expect(
      profile.user.social_identities.map((identity) => identity.provider_email),
    ).not.toContain('hers@acme.test')
  })

// turystack:end
  databaseTest('reads a customer the team never invited with no role on the backoffice', async () => {
    const profile = await getProfile.execute(
      {
        audience: 'platform',
        user_id: ana.user_id,
      },
      SYSTEM,
    )

    expect(profile).toMatchObject({
      permissions: [],
      role: null,
    })
  })
})
