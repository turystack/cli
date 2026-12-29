// turystack:file-if sign_in_social
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockUserSocialIdentity } from '@/entities/user-social-identity/index.js'
// turystack:if email_proof
import { mockUser, type User } from '@/entities/user/index.js'
// turystack:else
import { mockUser } from '@/entities/user/index.js'
// turystack:end
import { FindSocialUserUseCase } from '@/use-cases/user/find-social-user/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


// turystack:if email_proof
const VERIFIED_AT = new Date('2026-09-07T09:41:00.000Z')
// turystack:end

const socialProfile = {
  email: 'Ana@Acme.test',
  email_verified: true,
  id: '104729183746501928374',
  name: 'Ana Ribeiro',
  provider: '__SOCIAL_PROVIDER__',
} as const

function resolveSocialUser(
  identity: unknown,
// turystack:if email_proof
  holder: User | undefined = undefined,
// turystack:end
) {
// turystack:if email_proof
  const userRepository = fakeRepository<'iam_user'>({
    findFirst: holder,
  })
// turystack:end
  const userSocialIdentityRepository = fakeRepository<'iam_user_social_identity'>({
    findFirst: identity,
  })

  return {
    resolveSocialUser: new FindSocialUserUseCase(
// turystack:if email_proof
      userRepository,
// turystack:end
      userSocialIdentityRepository,
    ),
// turystack:if email_proof
    userRepository,
// turystack:end
    userSocialIdentityRepository,
  }
}

describe('FindSocialUserUseCase', () => {
  it('answers the account the provider identity is linked to', async () => {
    const ana = mockUser()
    const {
      resolveSocialUser: resolve,
// turystack:if email_proof
      userRepository,
// turystack:end
      userSocialIdentityRepository,
    } = resolveSocialUser(
      Object.assign(mockUserSocialIdentity(), {
        user: ana,
      }),
    )

    await expect(resolve.execute(socialProfile, SYSTEM)).resolves.toEqual({
      linkNeeded: false,
      user: ana,
    })
    expect(
      readQuery(
        vi.mocked(userSocialIdentityRepository.findFirst).mock.calls[0]?.[0],
      ).where,
    ).toEqual({
      and: [
        {
          eq: [
            'provider',
            '__SOCIAL_PROVIDER__',
          ],
        },
        {
          eq: [
            'provider_user_id',
            '104729183746501928374',
          ],
        },
      ],
    })
// turystack:if email_proof
    expect(userRepository.findFirst).not.toHaveBeenCalled()
// turystack:end
  })

  it('refuses an identity linked to an account since removed', async () => {
// turystack:if email_proof
    const { resolveSocialUser: resolve, userRepository } = resolveSocialUser(
// turystack:else
    const { resolveSocialUser: resolve } = resolveSocialUser(
// turystack:end
      Object.assign(mockUserSocialIdentity(), {
        user: null,
      }),
    )

    await expect(resolve.execute(socialProfile, SYSTEM)).rejects.toThrow(
      iamExceptions.invalidCredentials,
    )
// turystack:if email_proof
    expect(userRepository.findFirst).not.toHaveBeenCalled()
// turystack:end
  })

// turystack:if email_proof
  it('answers the account holding the vouched address, saying the identity still needs its link', async () => {
    const ana = mockUser()
    const { resolveSocialUser: resolve, userRepository } = resolveSocialUser(
      undefined,
      ana,
    )

    await expect(resolve.execute(socialProfile, SYSTEM)).resolves.toEqual({
      linkNeeded: true,
      user: ana,
    })
    expect(
      readQuery(vi.mocked(userRepository.findFirst).mock.calls[0]?.[0]).where,
// turystack:if email_verification && sign_up_phone_code
    ).toEqual({
      and: [
        {
          eq: [
            'email',
            'ana@acme.test',
          ],
        },
// turystack:if contact_claim_by_either
        {
          or: [
            {
              isNotNull: 'email_verified_at',
            },
            {
              isNull: 'phone_verified_at',
            },
          ],
        },
// turystack:else
        {
          isNotNull: 'email_verified_at',
        },
// turystack:end
      ],
    })
// turystack:else
    ).toEqual({
      eq: [
        'email',
        'ana@acme.test',
      ],
    })
// turystack:end
  })

// turystack:end
  it('answers nobody when no account holds the vouched address', async () => {
    const { resolveSocialUser: resolve } = resolveSocialUser(undefined)

    await expect(resolve.execute(socialProfile, SYSTEM)).resolves.toBeUndefined()
  })

// turystack:if email_proof
  it('never matches an account by an address the provider does not vouch for', async () => {
    const { resolveSocialUser: resolve, userRepository } = resolveSocialUser(
      undefined,
      mockUser(),
    )

    await expect(
      resolve.execute({
        ...socialProfile,
        email_verified: false,
      }, SYSTEM),
    ).resolves.toBeUndefined()
    expect(userRepository.findFirst).not.toHaveBeenCalled()
  })
// turystack:end
})

describe('FindSocialUserUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      FindSocialUserUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let findSocialUser: FindSocialUserUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    findSocialUser = database.get(FindSocialUserUseCase)
  })

  async function ana() {
    return database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
// turystack:if email_proof
      email: 'ana@acme.test',
      email_verified_at: VERIFIED_AT,
// turystack:end
      locale: 'en',
      name: 'Ana Ribeiro',
      time_zone: 'UTC',
    }, SYSTEM)
  }

  databaseTest('answers the account a linked identity belongs to', async () => {
    const user = await ana()

    await database.repository('iam_user_social_identity').insert({
      provider: '__SOCIAL_PROVIDER__',
      provider_email: 'ana@acme.test',
      provider_user_id: socialProfile.id,
      user_id: user.user_id,
    }, SYSTEM)

    await expect(findSocialUser.execute(socialProfile, SYSTEM)).resolves.toMatchObject({
      linkNeeded: false,
      user: {
        user_id: user.user_id,
      },
    })
  })

// turystack:if email_proof
  databaseTest('finds the holder of the vouched address and writes nothing', async () => {
    const user = await ana()

    await expect(findSocialUser.execute(socialProfile, SYSTEM)).resolves.toMatchObject({
      linkNeeded: true,
      user: {
        user_id: user.user_id,
      },
    })
    await expect(
      database.repository('iam_user_social_identity').count(SYSTEM),
    ).resolves.toBe(0)
  })

// turystack:end
  databaseTest('answers nobody for an address no account holds', async () => {
    await expect(findSocialUser.execute(socialProfile, SYSTEM)).resolves.toBeUndefined()
  })
})
