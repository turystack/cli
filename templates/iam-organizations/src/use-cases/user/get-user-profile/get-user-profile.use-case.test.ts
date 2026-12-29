import { Role } from '@/entities/role/index.js'
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { mockMembership } from '@/entities/membership/index.js'
import { mockUser, mockUserContacts, type User } from '@/entities/user/index.js'
import { GetUserProfileUseCase } from '@/use-cases/user/get-user-profile/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import { CreateMembershipUseCase } from '@/use-cases/membership/create-membership/index.js'
import { CreateOrganizationUseCase } from '@/use-cases/organization/create-organization/index.js'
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

const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

const organization = {
  name: 'Acme Viagens',
  organization_id: ORGANIZATION_ID,
  slug: 'acme-viagens',
  status: 'active',
}

const owner = {
  key: 'owner',
  name: 'Owner',
  role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
  role_permissions: [
    {
      permission: {
        key: 'console:member.invite',
      },
    },
    {
      permission: null,
    },
  ],
}

function getProfile(relations: {
  memberships: unknown[]
}) {
  const user = Object.assign(
    mockUser({
// turystack:if email
      email_verified_at: new Date('2026-09-02T10:00:00.000Z'),
// turystack:end
    }),
// turystack:if sign_in_social
    {
      social_identities: [
        mockUserSocialIdentity(),
      ],
    },
// turystack:end
    relations,
  )
  const userRepository = fakeRepository<'iam_user'>({
    findByIdOrThrow: user,
  })

  return {
    getProfile: new GetUserProfileUseCase(userRepository),
    userRepository,
  }
}

describe('GetUserProfileUseCase', () => {
  it('describes the person, the organization signed in to and the role’s keys', async () => {
    const { getProfile: get, userRepository } = getProfile({
      memberships: [
        Object.assign(mockMembership(), {
          organization,
          role: owner,
        }),
      ],
    })

    const profile = await get.execute({
      organization_id: ORGANIZATION_ID,
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    }, SYSTEM)

    expect(profile).toEqual({
      organization: {
        name: 'Acme Viagens',
        organization_id: ORGANIZATION_ID,
        slug: 'acme-viagens',
        status: 'active',
      },
      permissions: [
        'console:member.invite',
      ],
      role: {
        key: 'owner',
        name: 'Owner',
        role_id: owner.role_id,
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
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
      },
    })

    const [id, , query] = vi.mocked(userRepository.findByIdOrThrow).mock.calls[0] ?? []
    const relations = (
      query as {
        with: {
          memberships: {
            where: unknown
          }
        }
      }
    ).with

    expect(id).toBe('usr_00UTbTGAj02vptbQdLyYx7M8')
    expect(readQuery(relations.memberships).where).toEqual({
      eq: [
        'organization_id',
        ORGANIZATION_ID,
      ],
    })
  })

  it('describes a person signed in to no organization with the keys of their own account, reading no membership', async () => {
    const { getProfile: get, userRepository } = getProfile({
      memberships: [],
    })

    const profile = await get.execute({
      organization_id: null,
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    }, SYSTEM)

    expect(profile).toMatchObject({
      organization: null,
      permissions: Role.ownAccountKeys('organization'),
      role: null,
    })

    const [, , query] = vi.mocked(userRepository.findByIdOrThrow).mock.calls[0] ?? []
    const relations = (
      query as {
        with: {
          memberships: {
            where: unknown
          }
        }
      }
    ).with

    expect(readQuery(relations.memberships).where).toEqual({
      never: true,
    })
  })

  it('answers no role when the membership’s role is gone', async () => {
    const { getProfile: get } = getProfile({
      memberships: [
        Object.assign(mockMembership(), {
          organization,
          role: null,
        }),
      ],
    })

    const profile = await get.execute({
      organization_id: ORGANIZATION_ID,
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    }, SYSTEM)

    expect(profile).toMatchObject({
      permissions: Role.ownAccountKeys('organization'),
      role: null,
    })
  })


  it('refuses an organization the person holds no membership in as not found', async () => {
    const { getProfile: get } = getProfile({
      memberships: [],
    })

    await expect(
      get.execute({
        organization_id: ORGANIZATION_ID,
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
  })

  it('refuses an id with no account as a user not found', async () => {
    const userRepository = fakeRepository<'iam_user'>({
      findByIdOrThrow: vi.fn(async (_id: unknown, notFound: () => Error) => {
        throw notFound()
      }),
    })

    await expect(
      new GetUserProfileUseCase(userRepository).execute({
        organization_id: null,
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7QF',
      }, SYSTEM),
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
      CreateMembershipUseCase,
      CreateOrganizationUseCase,
      GetUserProfileUseCase,
      GetShippedRoleUseCase,
      CreateUserUseCase,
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
  let organizationId: PrefixedId<'org'>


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

    const organization = await database.get(CreateOrganizationUseCase).execute({
      name: 'Acme Viagens',
    }, SYSTEM)
    const owner = await database.get(GetShippedRoleUseCase).execute({
      key: 'owner',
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

  databaseTest('reads the organization signed in to and the role’s keys', async () => {
    const profile = await getProfile.execute({
      organization_id: organizationId,
      user_id: ana.user_id,
    }, SYSTEM)

    expect(profile).toMatchObject({
      organization: {
        name: 'Acme Viagens',
        organization_id: organizationId,
        slug: 'acme-viagens',
      },
      role: {
        key: 'owner',
      },
      user: {
        ...mockUserContacts('ana@acme.test'),
// turystack:if sign_in_password
        has_password: true,
// turystack:end
      },
    })
    expect(profile.permissions).toContain('console:member.invite')
  })

  databaseTest('reads a person signed in to no organization with the keys of their own account', async () => {
    const profile = await getProfile.execute({
      organization_id: null,
      user_id: ana.user_id,
    }, SYSTEM)

    expect(profile).toMatchObject({
      organization: null,
      permissions: Role.ownAccountKeys('organization'),
      role: null,
    })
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
      organization_id: null,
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
  databaseTest('refuses an organization the person is not a member of as not found', async () => {
    await expect(
      getProfile.execute({
        organization_id: 'org_00UTbS6uO030GzsnP45TGzr5',
        user_id: ana.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
  })

  databaseTest('refuses an id with no account as a user not found', async () => {
    await expect(
      getProfile.execute({
        organization_id: null,
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7QF',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.userNotFound)
  })
})
