// turystack:file-if sign_in_password
import { systemReader } from '@turystack/nestjs-context'
import { aroundEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fixedClock } from '@turystack/nestjs-context/testing'
import { type Repository, Transactional, transactionState } from '@turystack/nestjs-database'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { iamExceptions } from '@/support/iam.exceptions.js'
import {
  mockUser,
  mockUserContacts,
  mockUserIdentifier,
  SIGN_IN_FAILURE_LIMIT,
  User,
  UserLastSignInChanged,
} from '@/entities/user/index.js'
import { VerifyUserPasswordUseCase } from '@/use-cases/user/verify-user-password/index.js'
import { Injectable } from '@nestjs/common'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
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
const UNLOCKS_AT = new Date('2026-09-07T09:56:00.000Z')

const PASSWORD_HASH = await User.hash('Sup3rSecret!23')

// Whether each write ran apart from the caller's transaction.
const TRANSACTION = Symbol('transaction')

// One object per transaction, whatever the engine under it.
const currentTransaction = () => transactionState(TRANSACTION, () => ({}))

let callerTransaction: object | undefined

const writtenOutside: boolean[] = []

// Each write answers its rows in turn; past the end, the row it was given.
function signInWithPassword(user: User | undefined, writes: User[][] = [], reread = user) {
  const userRepository = fakeRepository<'iam_user'>({
    findById: reread,
    findFirst: user,
    updateMany: vi.fn(async () => {
      writtenOutside.push(currentTransaction() !== callerTransaction)

      return writes.shift() ?? [
        user,
      ]
    }),
  })

  return {
    signInWithPassword: new VerifyUserPasswordUseCase(userRepository, fixedClock(NOW), publisherService),
    userRepository,
  }
}

function withPassword(overrides: Parameters<typeof mockUser>[0] = {}) {
  return mockUser({
    password_hash: PASSWORD_HASH,
    ...overrides,
  })
}

class CallerTransaction {
  @Transactional()
  async run(work: () => Promise<void>): Promise<void> {
    await work()
  }
}

describe('VerifyUserPasswordUseCase', () => {
  beforeEach(() => {
    writtenOutside.length = 0
  })

  aroundEach(async (runTest) => {
    await new CallerTransaction().run(async () => {
      callerTransaction = currentTransaction()

      await runTest()
    })
  })

  it('signs in with the right password, stamps it and clears the failures', async () => {
    const ana = withPassword({
      failed_sign_in_attempts: 3,
    })
    const { signInWithPassword: signIn, userRepository } =
      signInWithPassword(ana)

    await expect(
      signIn.execute({
// turystack:if phone_proof && email_proof
        identifier: ' ANA@acme.test',
// turystack:end
// turystack:if phone_proof && !email_proof
        identifier: ' +5511998877665 ',
// turystack:end
// turystack:if !phone_proof
        email: ' ANA@acme.test',
// turystack:end
        password: 'Sup3rSecret!23',
      }, SYSTEM),
    ).resolves.toBe(ana)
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
        {
          isNotNull: 'email_verified_at',
        },
      ],
    })
// turystack:end
// turystack:if email_proof && !email_verification || email_proof && !sign_up_phone_code || !phone_proof
    ).toEqual({
      eq: [
        'email',
        'ana@acme.test',
      ],
    })
// turystack:end
// turystack:if phone_proof && !email_proof
    ).toEqual({
      eq: [
        'phone',
        '+5511998877665',
      ],
    })
// turystack:end
    expect(vi.mocked(userRepository.updateMany).mock.calls[0]?.[0]?.data).toEqual({
      failed_sign_in_attempts: 0,
      last_signed_in_at: NOW,
      sign_in_unlocks_at: null,
    })
    expect(writtenOutside).toEqual([
      false,
    ])
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserLastSignInChanged,
      expect.objectContaining({
        identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8#2026-09-01T14:20:02.000Z',
      }),
    )
  })

  it('counts a wrong password apart from the caller’s transaction, and refuses it', async () => {
    const ana = withPassword({
      failed_sign_in_attempts: 1,
    })
    const { signInWithPassword: signIn, userRepository } =
      signInWithPassword(ana)

    await expect(
      signIn.execute({
        ...mockUserIdentifier('ana@acme.test'),
        password: 'Wr0ngSecret!00',
      }, SYSTEM),
    ).rejects.toMatchObject({
      code: iamExceptions.invalidCredentials.code,
    })
    expect(vi.mocked(userRepository.updateMany).mock.calls[0]?.[0]?.data).toEqual({
      failed_sign_in_attempts: 2,
      sign_in_unlocks_at: null,
    })
    expect(writtenOutside).toEqual([
      true,
    ])
  })

  it('locks the password sign-in on the failure that reaches the limit', async () => {
    const ana = withPassword({
      failed_sign_in_attempts: SIGN_IN_FAILURE_LIMIT - 1,
    })
    const { signInWithPassword: signIn, userRepository } =
      signInWithPassword(ana)

    await expect(
      signIn.execute({
        ...mockUserIdentifier('ana@acme.test'),
        password: 'Wr0ngSecret!00',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invalidCredentials)
    expect(vi.mocked(userRepository.updateMany).mock.calls[0]?.[0]?.data).toEqual({
      failed_sign_in_attempts: SIGN_IN_FAILURE_LIMIT,
      sign_in_unlocks_at: UNLOCKS_AT,
    })
  })

  it('refuses even the right password while locked, and counts nothing', async () => {
    const ana = withPassword({
      failed_sign_in_attempts: SIGN_IN_FAILURE_LIMIT,
      sign_in_unlocks_at: UNLOCKS_AT,
    })
    const { signInWithPassword: signIn, userRepository } =
      signInWithPassword(ana)

    await expect(
      signIn.execute({
        ...mockUserIdentifier('ana@acme.test'),
        password: 'Sup3rSecret!23',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invalidCredentials)
    expect(userRepository.updateMany).not.toHaveBeenCalled()
  })

  it('starts the count again after a lock has lapsed', async () => {
    const ana = withPassword({
      failed_sign_in_attempts: SIGN_IN_FAILURE_LIMIT,
      sign_in_unlocks_at: new Date('2026-09-07T09:00:00.000Z'),
    })
    const { signInWithPassword: signIn, userRepository } =
      signInWithPassword(ana)

    await expect(
      signIn.execute({
        ...mockUserIdentifier('ana@acme.test'),
        password: 'Wr0ngSecret!00',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invalidCredentials)
    expect(vi.mocked(userRepository.updateMany).mock.calls[0]?.[0]?.data).toEqual({
      failed_sign_in_attempts: 1,
      sign_in_unlocks_at: null,
    })
  })

  it('counts a failure over the one counted meanwhile, never the same number twice', async () => {
    const { signInWithPassword: signIn, userRepository } = signInWithPassword(
      withPassword({
        failed_sign_in_attempts: 1,
      }),
      [
        [],
      ],
      withPassword({
        failed_sign_in_attempts: 2,
      }),
    )

    await expect(
      signIn.execute({
        ...mockUserIdentifier('ana@acme.test'),
        password: 'Wr0ngSecret!00',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invalidCredentials)
    expect(
      vi.mocked(userRepository.updateMany).mock.calls.map(([write]) => write.data),
    ).toEqual([
      {
        failed_sign_in_attempts: 2,
        sign_in_unlocks_at: null,
      },
      {
        failed_sign_in_attempts: 3,
        sign_in_unlocks_at: null,
      },
    ])
  })

  it('refuses the right password when the sign-in locked while it was checked', async () => {
    const { signInWithPassword: signIn } = signInWithPassword(
      withPassword(),
      [
        [],
      ],
      withPassword({
        failed_sign_in_attempts: SIGN_IN_FAILURE_LIMIT,
        sign_in_unlocks_at: UNLOCKS_AT,
      }),
    )

    await expect(
      signIn.execute({
        ...mockUserIdentifier('ana@acme.test'),
        password: 'Sup3rSecret!23',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invalidCredentials)
  })

  it('hashes the password of an address with no account too, so the time taken tells nothing', async () => {
    const hash = vi.spyOn(User, 'hash')
    const { signInWithPassword: signIn } = signInWithPassword(undefined)

    await expect(
      signIn.execute({
        ...mockUserIdentifier('nobody@acme.test'),
        password: 'Sup3rSecret!23',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invalidCredentials)
    expect(hash).toHaveBeenCalledOnce()
    hash.mockRestore()
  })

// turystack:if email_proof && phone_proof
  it('looks a number up by the phone', async () => {
    const { signInWithPassword: signIn, userRepository } =
      signInWithPassword(withPassword())

    await signIn.execute({
      identifier: '+5511998877665',
      password: 'Sup3rSecret!23',
    }, SYSTEM)

    expect(
      readQuery(vi.mocked(userRepository.findFirst).mock.calls[0]?.[0]).where,
    ).toEqual({
      eq: [
        'phone',
        '+5511998877665',
      ],
    })
  })

// turystack:end
  it('refuses an address with no account like a wrong password', async () => {
    const { signInWithPassword: signIn, userRepository } =
      signInWithPassword(undefined)

    await expect(
      signIn.execute({
        ...mockUserIdentifier('nobody@acme.test'),
        password: 'Sup3rSecret!23',
      }, SYSTEM),
    ).rejects.toMatchObject({
      code: iamExceptions.invalidCredentials.code,
    })
    expect(userRepository.updateMany).not.toHaveBeenCalled()
  })

  it('refuses an account with no password like a wrong one', async () => {
    const { signInWithPassword: signIn, userRepository } =
      signInWithPassword(mockUser())

    await expect(
      signIn.execute({
        ...mockUserIdentifier('ana@acme.test'),
        password: 'Sup3rSecret!23',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invalidCredentials)
    expect(userRepository.updateMany).not.toHaveBeenCalled()
  })

  it('refuses a sign-in sent with no password, and does not count it', async () => {
    const { signInWithPassword: signIn, userRepository } =
      signInWithPassword(withPassword())

    await expect(
      signIn.execute({
        ...mockUserIdentifier('ana@acme.test'),
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invalidCredentials)
    expect(userRepository.updateMany).not.toHaveBeenCalled()
  })
})

describe(
  'VerifyUserPasswordUseCase, on the database',
  {
    meta: {
      committed: true,
    },
  },
  () => {
  // The caller's transaction a refusal rolls back. Its own write touches another
  // row: holding a lock on the person's row would stall the count made apart.
  @Injectable()
  class InOneTransaction {
    @Transactional()
    run<T>(work: () => Promise<T>): Promise<T> {
      return work()
    }
  }

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      InOneTransaction,
      CreateUserUseCase,
      VerifyUserPasswordUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let inOneTransaction: InOneTransaction
  let signInWithPassword: VerifyUserPasswordUseCase
  let userRepository: Repository<'iam_user'>
  let ana: User


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    inOneTransaction = database.get(InOneTransaction)
    signInWithPassword = database.get(VerifyUserPasswordUseCase)
    userRepository = database.repository('iam_user')

    ana = await database.get(CreateUserUseCase).execute({
      ...mockUserContacts('ana@acme.test'),
      locale: 'en',
      name: 'Ana Ribeiro',
      password: 'Sup3rSecret!23',
    }, SYSTEM)
  })

  function signInRolledBack(password: string) {
    return inOneTransaction.run(async () => {
      await database.get(CreateUserUseCase).execute({
        ...mockUserContacts('rolled.back@acme.test'),
        locale: 'en',
        name: 'Rolled Back',
        password: 'Sup3rSecret!23',
      }, SYSTEM)

      return signInWithPassword.execute({
        ...mockUserIdentifier('ana@acme.test'),
        password,
      }, SYSTEM)
    })
  }

  databaseTest('keeps the failure count after the refusal rolls the caller’s transaction back', async () => {
    await expect(signInRolledBack('Wr0ngSecret!00')).rejects.toThrow(
      iamExceptions.invalidCredentials,
    )

    const stored = await userRepository.findById(ana.user_id, SYSTEM)

    await expect(userRepository.count(SYSTEM)).resolves.toBe(1)
    expect(stored?.failed_sign_in_attempts).toBe(1)
  })

  databaseTest('locks the password sign-in at the limit, then refuses even the right password', async () => {
    for (let attempt = 0; attempt < SIGN_IN_FAILURE_LIMIT; attempt += 1) {
      await expect(signInRolledBack('Wr0ngSecret!00')).rejects.toThrow(
        iamExceptions.invalidCredentials,
      )
    }

    const locked = await userRepository.findById(ana.user_id, SYSTEM)

    expect(locked?.failed_sign_in_attempts).toBe(SIGN_IN_FAILURE_LIMIT)
    expect(locked?.sign_in_unlocks_at).toBeInstanceOf(Date)
    await expect(signInRolledBack('Sup3rSecret!23')).rejects.toThrow(
      iamExceptions.invalidCredentials,
    )
  })

  databaseTest('counts every wrong password of the same instant, and locks', async () => {
    const tries = await Promise.allSettled(
      Array.from({
        length: SIGN_IN_FAILURE_LIMIT * 2,
      }, () =>
        signInWithPassword.execute({
          ...mockUserIdentifier('ana@acme.test'),
          password: 'Wr0ngSecret!00',
        }, SYSTEM),
      ),
    )
    const stored = await userRepository.findById(ana.user_id, SYSTEM)

    expect(tries.every((attempt) => attempt.status === 'rejected')).toBe(true)
    expect(stored?.failed_sign_in_attempts).toBe(SIGN_IN_FAILURE_LIMIT)
    expect(stored?.sign_in_unlocks_at).toBeInstanceOf(Date)
  })

  databaseTest('clears the failures on the right password and stamps the sign-in', async () => {
    await expect(signInRolledBack('Wr0ngSecret!00')).rejects.toThrow(
      iamExceptions.invalidCredentials,
    )

    await signInWithPassword.execute({
      ...mockUserIdentifier('ana@acme.test'),
      password: 'Sup3rSecret!23',
    }, SYSTEM)

    const stored = await userRepository.findById(ana.user_id, SYSTEM)

    expect(stored?.failed_sign_in_attempts).toBe(0)
    expect(stored?.sign_in_unlocks_at).toBeNull()
    expect(stored?.last_signed_in_at).toBeInstanceOf(Date)
  })
  },
)
