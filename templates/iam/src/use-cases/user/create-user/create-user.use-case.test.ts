import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { fixedClock } from '@turystack/nestjs-context/testing'
// turystack:if account_form
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
// turystack:else
import { fakeRepository } from '@turystack/nestjs-database/testing'
// turystack:end
import { iamExceptions } from '@/support/iam.exceptions.js'
// turystack:if sign_in_social
import { mockUserSocialIdentity } from '@/entities/user-social-identity/index.js'
// turystack:end
import {
// turystack:if phone_required
  mockPhoneOf,
// turystack:end
  DEFAULT_TIME_ZONE,
  mockUser,
  mockUserContacts,
// turystack:if account_form
  UserCreated,
// turystack:end
} from '@/entities/user/index.js'
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import type { Repository } from '@turystack/nestjs-database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const NOW = new Date('2026-09-07T09:41:00.000Z')

function registerUser(taken = false) {
  const user = mockUser()
  const userRepository = fakeRepository<'iam_user'>({
    exists: taken,
    insert: user,
  })
// turystack:if sign_in_social
  const userSocialIdentityRepository = fakeRepository<'iam_user_social_identity'>({
    insert: mockUserSocialIdentity(),
  })
// turystack:end

  return {
    registerUser: new CreateUserUseCase(
      userRepository,
// turystack:if sign_in_social
      userSocialIdentityRepository,
// turystack:end
      fixedClock(NOW),
      publisherService,
    ),
    user,
    userRepository,
// turystack:if sign_in_social
    userSocialIdentityRepository,
// turystack:end
  }
}

// turystack:if sign_in_social
const socialProfile = {
  email: 'Ana@Acme.test',
  email_verified: true,
  id: '104729183746501928374',
  name: 'Ana Ribeiro',
  provider: '__SOCIAL_PROVIDER__',
} as const

// turystack:end
describe('CreateUserUseCase', () => {
// turystack:if account_form
// turystack:if sign_in_password
  it('opens the account with its contacts and only the hash of the password', async () => {
// turystack:else
  it('opens the account with its contacts', async () => {
// turystack:end
    const { registerUser: register, userRepository } = registerUser()

    await register.execute({
// turystack:if email
      email: ' ANA@acme.test ',
// turystack:end
      locale: 'pt-br',
      name: 'Ana Ribeiro',
// turystack:if sign_in_password
      password: 'Sup3rSecret!23',
// turystack:end
// turystack:if phone_required
      phone: '+5511998877665',
// turystack:end
    }, SYSTEM)

    const [row] = vi.mocked(userRepository.insert).mock.calls[0] ?? []
// turystack:if sign_in_password
    const stored = mockUser({
      password_hash: row?.password_hash as string,
    })
// turystack:end

    expect(row).toMatchObject({
// turystack:if email_required
      email: 'ana@acme.test',
      email_verified_at: null,
// turystack:end
// turystack:if email && !email_required
      email: 'ana@acme.test',
      email_verified_at: NOW,
// turystack:end
// turystack:if sign_up_phone_code
      last_signed_in_at: NOW,
// turystack:else
      last_signed_in_at: null,
// turystack:end
      locale: 'pt-br',
      name: 'Ana Ribeiro',
// turystack:if sign_in_password
      password_changed_at: NOW,
// turystack:end
// turystack:if phone_required
      phone: '+5511998877665',
// turystack:end
// turystack:if sign_up_phone_code
      phone_verified_at: NOW,
// turystack:end
      time_zone: DEFAULT_TIME_ZONE,
    })
// turystack:if sign_in_password
    expect(row?.password_hash).not.toContain('Sup3rSecret!23')
    await expect(stored.verifyCredential('Sup3rSecret!23')).resolves.toBe(true)
// turystack:end
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserCreated,
      expect.objectContaining({
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
      }),
    )
  })

// turystack:end
// turystack:if email_required
// turystack:if account_form
  it('takes the address an invitation proved as verified, and the zone the browser reported', async () => {
    const { registerUser: register, userRepository } = registerUser()

    await register.execute({
      email: 'ana@acme.test',
      email_verified: true,
      locale: 'en',
      name: 'Ana Ribeiro',
// turystack:if sign_in_password
      password: 'Sup3rSecret!23',
// turystack:end
// turystack:if phone_required
      phone: '+5511998877665',
// turystack:end
      time_zone: 'America/Sao_Paulo',
    }, SYSTEM)

    expect(vi.mocked(userRepository.insert).mock.calls[0]?.[0]).toMatchObject({
      email_verified_at: NOW,
      last_signed_in_at: NOW,
      time_zone: 'America/Sao_Paulo',
    })
  })

// turystack:end
// turystack:end
// turystack:if !email_required
// turystack:if account_form
  it('keeps the zone the browser reported', async () => {
    const { registerUser: register, userRepository } = registerUser()

    await register.execute({
      locale: 'en',
      name: 'Ana Ribeiro',
// turystack:if sign_in_password
      password: 'Sup3rSecret!23',
// turystack:end
      phone: '+5511998877665',
      time_zone: 'America/Sao_Paulo',
    }, SYSTEM)

    expect(vi.mocked(userRepository.insert).mock.calls[0]?.[0]).toMatchObject({
      time_zone: 'America/Sao_Paulo',
    })
  })

// turystack:end
// turystack:end
// turystack:if email_required
// turystack:if account_form
  it('asks whether the address is taken counting removed accounts', async () => {
    const { registerUser: register, userRepository } = registerUser()

    await register.execute({
      email: 'ana@acme.test',
      locale: 'en',
      name: 'Ana Ribeiro',
// turystack:if sign_in_password
      password: 'Sup3rSecret!23',
// turystack:end
// turystack:if phone_required
      phone: '+5511998877665',
// turystack:end
    }, SYSTEM)

    expect(
      readQuery(vi.mocked(userRepository.exists).mock.calls[0]?.[0]),
    ).toEqual({
      orderBy: undefined,
// turystack:if email_verification && sign_up_phone_code
      where: {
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
      },
// turystack:else
      where: {
        eq: [
          'email',
          'ana@acme.test',
        ],
      },
// turystack:end
      withDeleted: true,
    })
  })

// turystack:end
// turystack:end
// turystack:if phone_required
// turystack:if account_form
  it('asks whether the number is taken counting removed accounts', async () => {
    const { registerUser: register, userRepository } = registerUser()

    await register.execute({
      ...mockUserContacts('ana@acme.test'),
      locale: 'en',
      name: 'Ana Ribeiro',
// turystack:if sign_in_password
      password: 'Sup3rSecret!23',
// turystack:end
    }, SYSTEM)

    expect(
      readQuery(vi.mocked(userRepository.exists).mock.lastCall?.[0]),
    ).toEqual({
      orderBy: undefined,
      where: {
        eq: [
          'phone',
          mockPhoneOf('ana@acme.test'),
        ],
      },
      withDeleted: true,
    })
  })

// turystack:end
// turystack:end
// turystack:if account_form
  it('refuses a contact already taken, and opens nothing', async () => {
    const { registerUser: register, userRepository } = registerUser(true)

    await expect(
      register.execute({
        ...mockUserContacts('ana@acme.test'),
        locale: 'en',
        name: 'Ana Ribeiro',
// turystack:if sign_in_password
        password: 'Sup3rSecret!23',
// turystack:end
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.alreadyRegistered)
    expect(userRepository.insert).not.toHaveBeenCalled()
  })

// turystack:end
// turystack:if email && !email_required
// turystack:if account_form
  it('opens the account without an address another account holds', async () => {
    const { registerUser: register, userRepository } = registerUser()

    vi.mocked(userRepository.exists)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true)
    await register.execute({
      email: 'ana@acme.test',
      locale: 'en',
      name: 'Ana Ribeiro',
// turystack:if sign_in_password
      password: 'Sup3rSecret!23',
// turystack:end
      phone: '+5511998877665',
    }, SYSTEM)

    expect(vi.mocked(userRepository.insert).mock.calls[0]?.[0]).toMatchObject({
      email: null,
      email_verified_at: null,
    })
  })

// turystack:end
// turystack:end
// turystack:if sign_in_social
  it('opens a provider account and links the identity', async () => {
    const {
      registerUser: register,
      user,
      userRepository,
      userSocialIdentityRepository,
    } = registerUser()

    const registered = await register.execute({
      locale: 'en',
// turystack:if phone_required
      phone: '+5511998877665',
// turystack:end
      social_identity: socialProfile,
    }, SYSTEM)

    expect(registered).toBe(user)
    expect(vi.mocked(userRepository.insert).mock.calls[0]?.[0]).toEqual({
// turystack:if email
      email: 'ana@acme.test',
      email_verified_at: NOW,
// turystack:end
      locale: 'en',
      name: 'Ana Ribeiro',
// turystack:if sign_in_password
      password_hash: null,
// turystack:end
// turystack:if phone_required
      phone: '+5511998877665',
// turystack:end
// turystack:if sign_up_phone_code
      phone_verified_at: NOW,
// turystack:end
      time_zone: DEFAULT_TIME_ZONE,
    })
    expect(userSocialIdentityRepository.insert).toHaveBeenCalledWith({
      provider: '__SOCIAL_PROVIDER__',
      provider_email: 'Ana@Acme.test',
      provider_user_id: '104729183746501928374',
      user_id: user.user_id,
    }, SYSTEM)
  })

// turystack:end
// turystack:if email_required
// turystack:if sign_in_social
  it('refuses a provider account whose address is not vouched, and opens nothing', async () => {
    const {
      registerUser: register,
      userRepository,
      userSocialIdentityRepository,
    } = registerUser()

    await expect(
      register.execute({
        locale: 'en',
// turystack:if phone_required
        phone: '+5511998877665',
// turystack:end
        social_identity: {
          ...socialProfile,
          email_verified: false,
        },
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.providerEmailUnverified)
    expect(userRepository.insert).not.toHaveBeenCalled()
    expect(userSocialIdentityRepository.insert).not.toHaveBeenCalled()
  })

// turystack:end
// turystack:end
// turystack:if sign_in_social
  it('refuses a provider account whose contact is taken, and links nothing', async () => {
    const {
      registerUser: register,
      userRepository,
      userSocialIdentityRepository,
    } = registerUser(true)

    await expect(
      register.execute({
        locale: 'en',
// turystack:if phone_required
        phone: '+5511998877665',
// turystack:end
        social_identity: socialProfile,
      }, SYSTEM),
// turystack:if email_required
    ).rejects.toThrow(iamExceptions.invalidCredentials)
// turystack:end
// turystack:if !email_required
    ).rejects.toThrow(iamExceptions.alreadyRegistered)
// turystack:end
    expect(userRepository.insert).not.toHaveBeenCalled()
    expect(userSocialIdentityRepository.insert).not.toHaveBeenCalled()
  })
// turystack:end
})

describe('CreateUserUseCase, on the database', () => {
// turystack:if sign_in_social
  const socialProfile = {
    email: 'ana@acme.test',
    email_verified: true,
    id: '104729183746501928374',
    name: 'Ana Ribeiro',
    provider: '__SOCIAL_PROVIDER__',
  } as const

// turystack:end
  const ana = {
    ...mockUserContacts('ana@acme.test'),
    locale: 'en',
// turystack:if account_form
    name: 'Ana Ribeiro',
// turystack:if sign_in_password
    password: 'Sup3rSecret!23',
// turystack:end

// turystack:else
    social_identity: socialProfile,
// turystack:end
  } as const

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CreateUserUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let registerUser: CreateUserUseCase
  let userRepository: Repository<'iam_user'>
// turystack:if sign_in_social
  let userSocialIdentityRepository: Repository<'iam_user_social_identity'>
// turystack:end

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    registerUser = database.get(CreateUserUseCase)
    userRepository = database.repository('iam_user')
// turystack:if sign_in_social
    userSocialIdentityRepository = database.repository('iam_user_social_identity')
// turystack:end
  })


// turystack:if account_form
// turystack:if sign_in_password
  databaseTest('stores the account under its contacts, with a password that verifies', async () => {
// turystack:else
  databaseTest('stores the account under its contacts', async () => {
// turystack:end
    const user = await registerUser.execute({
      ...ana,
// turystack:if email
      email: ' ANA@Acme.test ',
// turystack:end
    }, SYSTEM)
    const stored = await userRepository.findById(user.user_id, SYSTEM)

    expect(stored).toMatchObject({
// turystack:if email
      email: 'ana@acme.test',
// turystack:end
// turystack:if phone_required
      phone: mockPhoneOf('ana@acme.test'),
// turystack:end
      name: 'Ana Ribeiro',
      time_zone: DEFAULT_TIME_ZONE,
    })
// turystack:if sign_in_password
    expect(stored?.hasPassword()).toBe(true)
    await expect(stored?.verifyCredential('Sup3rSecret!23')).resolves.toBe(true)
// turystack:end
  })

// turystack:end
// turystack:if email_required
// turystack:if account_form
  databaseTest('refuses an address already held, whatever its case', async () => {
// turystack:if email_verification
    await registerUser.execute({
      ...ana,
      email_verified: true,
    }, SYSTEM)
// turystack:else
    await registerUser.execute(ana, SYSTEM)
// turystack:end

    await expect(
      registerUser.execute({
        ...ana,
// turystack:if phone_required
        ...mockUserContacts('bia@acme.test'),
// turystack:end
        email: 'Ana@ACME.test',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.alreadyRegistered)
  })

// turystack:end
// turystack:end
// turystack:if email_verification && sign_up_phone_code
// turystack:if account_form
  databaseTest('opens an account at an address somebody else said and never proved', async () => {
    await registerUser.execute(ana, SYSTEM)

    await expect(
      registerUser.execute({
        ...ana,
        phone: mockPhoneOf('bia@acme.test'),
      }, SYSTEM),
    ).resolves.toMatchObject({
      email: 'ana@acme.test',
    })
  })

// turystack:end
// turystack:end
// turystack:if phone_required
// turystack:if account_form
  databaseTest('refuses a number already held', async () => {
    await registerUser.execute(ana, SYSTEM)

    await expect(
      registerUser.execute({
        ...ana,
// turystack:if email_required
        email: 'bia@acme.test',
// turystack:end
      }, SYSTEM),
// turystack:if phone_proof
    ).rejects.toThrow(iamExceptions.alreadyRegistered)
// turystack:else
    ).rejects.toThrow(iamExceptions.phoneTaken)
// turystack:end
  })

// turystack:end
// turystack:end
// turystack:if account_form
  databaseTest('refuses the contact of a removed account, which keeps its row', async () => {
    const removed = await registerUser.execute(ana, SYSTEM)

    await userRepository.softDeleteById(removed.user_id, SYSTEM)

    await expect(registerUser.execute(ana, SYSTEM)).rejects.toThrow(
      iamExceptions.alreadyRegistered,
    )
    await expect(
      userRepository.count({ ...SYSTEM,
        withDeleted: true,
      }),
    ).resolves.toBe(1)
  })

// turystack:end
// turystack:if sign_in_social
  databaseTest('opens a provider account and links the identity to it', async () => {
    const user = await registerUser.execute({
      locale: 'en',
// turystack:if phone_required
      phone: mockPhoneOf('ana@acme.test'),
// turystack:end
      social_identity: socialProfile,
    }, SYSTEM)
    const identities = await userSocialIdentityRepository.findMany(SYSTEM)
// turystack:if email || sign_in_password
    const stored = await userRepository.findById(user.user_id, SYSTEM)
// turystack:end

// turystack:if sign_in_password
    expect(stored?.hasPassword()).toBe(false)
// turystack:end
// turystack:if email
    expect(stored?.isEmailVerified()).toBe(true)
// turystack:end
    expect(identities).toEqual([
      expect.objectContaining({
        provider: '__SOCIAL_PROVIDER__',
        provider_email: 'ana@acme.test',
        provider_user_id: '104729183746501928374',
        user_id: user.user_id,
      }),
    ])
  })

// turystack:end
// turystack:if sign_in_social
  databaseTest('refuses a provider account over the contact of a removed account, and links nothing', async () => {
    const removed = await registerUser.execute(ana, SYSTEM)

    await userRepository.softDeleteById(removed.user_id, SYSTEM)

    await expect(
      registerUser.execute({
        locale: 'en',
// turystack:if phone_required
        phone: mockPhoneOf('ana@acme.test'),
// turystack:end
        social_identity: socialProfile,
      }, SYSTEM),
// turystack:if email_required && !email_verification || email_required && !sign_up_phone_code
    ).rejects.toThrow(iamExceptions.invalidCredentials)
// turystack:end
// turystack:if !email_required || email_verification && sign_up_phone_code
    ).rejects.toThrow(iamExceptions.alreadyRegistered)
// turystack:end
// turystack:if account_form
    await expect(userSocialIdentityRepository.count(SYSTEM)).resolves.toBe(0)
// turystack:else
    // The removed account's own.
    await expect(userSocialIdentityRepository.count(SYSTEM)).resolves.toBe(1)
// turystack:end
  })
// turystack:end
})
