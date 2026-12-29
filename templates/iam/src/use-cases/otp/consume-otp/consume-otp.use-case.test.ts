import { Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { aroundEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fixedClock } from '@turystack/nestjs-context/testing'
import { getCurrentTransaction, type Repository, Transactional } from '@turystack/nestjs-database'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { iamExceptions } from '@/support/iam.exceptions.js'
import {
  MAX_OTP_ATTEMPTS,
  mockOtp,
  Otp,
  OtpConsumed,
} from '@/entities/otp/index.js'
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { NotificationService } from '@turystack/nestjs-notifications'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
// turystack:if email_verification && !sign_up_phone_code && sign_in_code
import { mockUserContact, mockUserContacts, mockUserIdentifier, type User } from '@/entities/user/index.js'
// turystack:else
import { mockUserContact, mockUserContacts, type User } from '@/entities/user/index.js'
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && sign_in_code
import { SignInWithCodeOrchestrator } from '@/orchestrators/session/sign-in-with-code/index.js'
// turystack:end
import { CreateOtpUseCase } from '@/use-cases/otp/create-otp/index.js'
// turystack:if email_verification && !sign_up_phone_code && sign_in_code
import { ChangeUserLastSignInUseCase } from '@/use-cases/user/change-user-last-sign-in/index.js'
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && sign_in_code
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && sign_in_code
import { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && sign_in_code
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
// turystack:end
// turystack:if !account_form
import { mockUserSocialIdentityProfile } from '@/entities/user-social-identity/index.js'
// turystack:end
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import type { ConsumeOtpInput } from '@/use-cases/otp/consume-otp/consume-otp.types.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const NOW = new Date('2026-09-07T09:45:00.000Z')
const USER_ID: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const CODE = '482913'
const CODE_HASH = await Otp.hash(CODE)

// Whether each write ran apart from the caller's transaction.
const writtenOutside: boolean[] = []

const TARGET = mockUserContact('ana@acme.test')

function issued(overrides: Parameters<typeof mockOtp>[0] = {}, contact = TARGET) {
  return Object.assign(
    mockOtp({
      code_hash: CODE_HASH,
      target: TARGET,
      ...overrides,
    }),
    {
      user: {
// turystack:if sign_up_phone_code
        phone: contact,
// turystack:else
        email: contact,
// turystack:end
      },
    },
  )
}

function consumeCode(
  otp: unknown,
  { counted = 1, consumed = 1 }: { counted?: number; consumed?: number } = {},
) {
  const otpRepository = fakeRepository<'iam_otp'>({
    findFirst: otp,
    updateMany: vi
      .fn()
      .mockImplementationOnce(async () => {
        writtenOutside.push(getCurrentTransaction() === undefined)

        return Array.from({ length: counted }, () => otp)
      })
      .mockImplementationOnce(async () => {
        writtenOutside.push(getCurrentTransaction() === undefined)

        return Array.from({ length: consumed }, () => otp)
      }),
  })

  return {
    consumeCode: new ConsumeOtpUseCase(otpRepository, fixedClock(NOW), publisherService),
    otpRepository,
  }
}

// A code that proves a contact the account does not hold yet.
const PROOF_PURPOSE = '__PROOF_PURPOSE__'

const input: ConsumeOtpInput = {
  code: CODE,
  purpose: '__OTP_PURPOSE__',
  target: ` ${TARGET.toUpperCase()}`,
} as const

@Injectable()
class CallerTransaction {
  @Transactional()
  run<T>(work: () => Promise<T>): Promise<T> {
    return work()
  }
}

describe('ConsumeOtpUseCase', () => {
  beforeEach(() => {
    writtenOutside.length = 0
  })

  aroundEach(async (runTest) => {
    await new CallerTransaction().run(runTest)
  })

  it('reads the latest unspent code of the purpose for the normalized contact', async () => {
    const otp = issued()
    const { consumeCode: consume, otpRepository } = consumeCode(otp)

    await expect(consume.execute(input, SYSTEM)).resolves.toEqual({
      user_id: otp.user_id,
    })

    const query = readQuery(
      vi.mocked(otpRepository.findFirst).mock.calls[0]?.[0],
    )

    expect(query.where).toEqual({
      and: [
        {
          eq: [
            'purpose',
            '__OTP_PURPOSE__',
          ],
        },
        {
          eq: [
            'target',
            TARGET,
          ],
        },
        {
          isNull: 'consumed_at',
        },
      ],
    })
    expect(query.orderBy).toEqual({
      desc: 'created_at',
    })
  })

  it('counts the attempt apart from the caller’s transaction on the value read, then spends the code once', async () => {
    const otp = issued({
      attempts: 2,
    })
    const { consumeCode: consume, otpRepository } = consumeCode(otp)

    await consume.execute(input, SYSTEM)

    const [count, spend] = vi.mocked(otpRepository.updateMany).mock.calls

    expect(count?.[0].data).toEqual({
      attempts: 3,
    })
    expect(readQuery(count?.[0]).where).toEqual({
      and: [
        {
          eq: [
            'otp_id',
            otp.otp_id,
          ],
        },
        {
          eq: [
            'attempts',
            2,
          ],
        },
        {
          isNull: 'consumed_at',
        },
      ],
    })
    expect(spend?.[0].data).toEqual({
      consumed_at: NOW,
    })
    expect(readQuery(spend?.[0]).where).toEqual({
      and: [
        {
          eq: [
            'otp_id',
            otp.otp_id,
          ],
        },
        {
          isNull: 'consumed_at',
        },
      ],
    })
    expect(writtenOutside).toEqual([
      true,
      false,
    ])
    expect(publisherService.publish).toHaveBeenCalledWith(
      OtpConsumed,
      expect.objectContaining({
        otp_id: 'otp_00UTbTj2G02x1IssiKt1PhOS',
      }),
    )
  })

  it('counts a wrong code and refuses it, spending nothing', async () => {
    const { consumeCode: consume, otpRepository } = consumeCode(issued())

    await expect(
      consume.execute({
        ...input,
        code: '000000',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.__OTP_REFUSAL__)
    expect(otpRepository.updateMany).toHaveBeenCalledOnce()
    expect(writtenOutside).toEqual([
      true,
    ])
  })

  it('refuses the right code when a racing guess took the same attempt', async () => {
    const { consumeCode: consume, otpRepository } = consumeCode(issued(), {
      counted: 0,
    })

    await expect(consume.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.__OTP_REFUSAL__,
    )
    expect(otpRepository.updateMany).toHaveBeenCalledOnce()
  })

  it('refuses a code another try spent in the meantime', async () => {
    const { consumeCode: consume } = consumeCode(issued(), {
      consumed: 0,
    })

    await expect(consume.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.__OTP_REFUSAL__,
    )
  })

  it.each([
    [
      'no code issued',
      undefined,
    ],
// turystack:if account_code
    [
      'a code whose account moved to another contact',
      issued({}, mockUserContact('ana.ribeiro@acme.test')),
    ],
    [
      'a code whose account is gone',
      Object.assign(mockOtp(), {
        user: null,
      }),
    ],
// turystack:end
    [
      'a code past its attempts',
      issued({
        attempts: MAX_OTP_ATTEMPTS,
      }),
    ],
    [
      'an expired code',
      issued({
        expires_at: NOW,
      }),
    ],
  ])('refuses %s, and counts nothing', async (_case, otp) => {
    const { consumeCode: consume, otpRepository } = consumeCode(otp)

    await expect(consume.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.__OTP_REFUSAL__,
    )
    expect(otpRepository.updateMany).not.toHaveBeenCalled()
  })

  it('refuses a code issued to someone else when the person is known', async () => {
    const { consumeCode: consume, otpRepository } = consumeCode(
      issued({
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7QF',
      }),
    )

    await expect(
      consume.execute({
        ...input,
        user_id: USER_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.__OTP_REFUSAL__)
    expect(otpRepository.updateMany).not.toHaveBeenCalled()
  })

  it('accepts the person’s own code when the person is known', async () => {
    const otp = issued()
    const { consumeCode: consume } = consumeCode(otp)

    await expect(
      consume.execute({
        ...input,
        user_id: USER_ID,
      }, SYSTEM),
    ).resolves.toEqual({
      user_id: otp.user_id,
    })
  })

  it('refuses a contact verification code as a failed verification', async () => {
    const { consumeCode: consume } = consumeCode(
      issued({
        purpose: PROOF_PURPOSE,
      }),
    )

    await expect(
      consume.execute({
        ...input,
        code: '000000',
        purpose: PROOF_PURPOSE,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.verificationFailed)
  })

  it('accepts a change code sent to the new contact, though the account still holds the old one', async () => {
    const otp = issued(
      {
        purpose: PROOF_PURPOSE,
        target: mockUserContact('ana.nova@acme.test'),
      },
    )
    const { consumeCode: consume } = consumeCode(otp)

    await expect(
      consume.execute({
        code: CODE,
        purpose: PROOF_PURPOSE,
        target: mockUserContact('ana.nova@acme.test').toUpperCase(),
        user_id: USER_ID,
      }, SYSTEM),
    ).resolves.toEqual({
      user_id: otp.user_id,
    })
  })

  it('refuses a change code that is not the person’s own as a failed verification', async () => {
    const { consumeCode: consume } = consumeCode(
      issued({
        purpose: PROOF_PURPOSE,
        target: mockUserContact('ana.nova@acme.test'),
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7QF',
      }),
    )

    await expect(
      consume.execute({
        code: CODE,
        purpose: PROOF_PURPOSE,
        target: mockUserContact('ana.nova@acme.test'),
        user_id: USER_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.verificationFailed)
  })
// turystack:if contact_code

  it('spends a sign-up code nobody owns yet', async () => {
    const { consumeCode: consume } = consumeCode(
      Object.assign(
        mockOtp({
          code_hash: CODE_HASH,
          purpose: 'sign_up',
          target: TARGET,
          user_id: null,
        }),
        {
          user: null,
        },
      ),
    )

    await expect(
      consume.execute({
        code: CODE,
        purpose: 'sign_up',
        target: TARGET,
      }, SYSTEM),
    ).resolves.toEqual({
      user_id: null,
    })
  })
// turystack:end
})

describe(
  'ConsumeOtpUseCase, on the database',
  {
    meta: {
      committed: true,
    },
  },
  () => {
  const notificationService = {
    send: vi.fn(),
  }

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CallerTransaction,
      ConsumeOtpUseCase,
// turystack:if email_verification && !sign_up_phone_code && sign_in_code
      ChangeUserLastSignInUseCase,
// turystack:end
      CreateUserUseCase,
      CreateOtpUseCase,
// turystack:if email_verification && !sign_up_phone_code && sign_in_code
      GetUserUseCase,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && sign_in_code
      RevokeSessionsUseCase,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && sign_in_code
      SignInWithCodeOrchestrator,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && sign_in_code
      VerifyUserEmailUseCase,
// turystack:end
      {
        provide: NotificationService,
        useValue: notificationService,
      },
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let consumeCode: ConsumeOtpUseCase
  let otpRepository: Repository<'iam_otp'>
// turystack:if account_code
  let userRepository: Repository<'iam_user'>
// turystack:end
  let ana: User


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    consumeCode = database.get(ConsumeOtpUseCase)
    otpRepository = database.repository('iam_otp')
// turystack:if account_code
    userRepository = database.repository('iam_user')
// turystack:end

    notificationService.send.mockReset()
    ana = await database.get(CreateUserUseCase).execute({
      ...mockUserContacts('ana@acme.test'),
      locale: 'en',
// turystack:if account_form
      name: 'Ana Ribeiro',
// turystack:if sign_in_password
      password: 'Sup3rSecret!23',
// turystack:end
// turystack:else
      social_identity: mockUserSocialIdentityProfile('ana@acme.test', 'Ana Ribeiro'),
// turystack:end
    }, SYSTEM)
  })

  async function sentCode(): Promise<string> {
    await database.get(CreateOtpUseCase).execute({
      locale: 'en',
      purpose: '__OTP_PURPOSE__',
      target: TARGET,
      user_id: ana.user_id,
    }, SYSTEM)

    const [, sent] = notificationService.send.mock.calls.at(-1) ?? []

    return (sent as { payload: { code: string } }).payload.code
  }

  // As whoever asks for it does: inside a transaction a refusal rolls back.
  function spend(code: string) {
    return database.get(CallerTransaction).run(() =>
      consumeCode.execute({
        code,
        purpose: '__OTP_PURPOSE__',
        target: TARGET,
      }, SYSTEM),
    )
  }

  function wrongTo(code: string): string {
    return code === '000000' ? '111111' : '000000'
  }

  databaseTest('keeps the attempt after a wrong code rolls the caller’s transaction back', async () => {
    const code = await sentCode()

    await expect(
      spend(wrongTo(code)),
    ).rejects.toThrow(iamExceptions.__OTP_REFUSAL__)

    const [otp] = await otpRepository.findMany(SYSTEM)

    expect(otp?.attempts).toBe(1)
    expect(otp?.consumed_at).toBeNull()
  })

// turystack:if email_verification && !sign_up_phone_code && sign_in_code
  databaseTest('leaves whoever opened the account unproved with no password and no session once the owner signs in', async () => {
    const sessionRepository = database.repository('iam_session')
    const squatter = await sessionRepository.insert({
      client: 'console',
      expires_at: new Date('2100-01-01T00:00:00.000Z'),
      method: '__SESSION_METHOD__',
      organization_id: null,
      refresh_token_hash: 'refresh-of-the-squatter',
      user_id: ana.user_id,
    }, SYSTEM)

    await database.get(SignInWithCodeOrchestrator).execute({
      code: await sentCode(),
      ...mockUserIdentifier('ana@acme.test'),
    })

    const owner = await userRepository.findById(ana.user_id, SYSTEM)
    const session = await sessionRepository.findById(squatter.session_id, SYSTEM)

    expect(owner?.isEmailVerified()).toBe(true)
    expect(owner?.hasPassword()).toBe(false)
    expect(session?.status).toBe('revoked')
  })

// turystack:end
  databaseTest('spends the right code once, and refuses it the second time', async () => {
    const code = await sentCode()

    await spend(code)

    const [otp] = await otpRepository.findMany(SYSTEM)

    expect(otp?.consumed_at).toBeInstanceOf(Date)
    await expect(
      spend(code),
    ).rejects.toThrow(iamExceptions.__OTP_REFUSAL__)
  })

  databaseTest('refuses the right code once its attempts are used up', async () => {
    const code = await sentCode()

    for (let attempt = 0; attempt < MAX_OTP_ATTEMPTS; attempt += 1) {
      await expect(
        spend(wrongTo(code)),
      ).rejects.toThrow(iamExceptions.__OTP_REFUSAL__)
    }

    await expect(
      spend(code),
    ).rejects.toThrow(iamExceptions.__OTP_REFUSAL__)

    const [otp] = await otpRepository.findMany(SYSTEM)

    expect(otp?.attempts).toBe(MAX_OTP_ATTEMPTS)
    expect(otp?.consumed_at).toBeNull()
  })

  databaseTest('refuses an expired code', async () => {
    const code = await sentCode()

    await otpRepository.updateMany({ ...SYSTEM,
      data: {
        expires_at: new Date('2000-01-01T00:00:00.000Z'),
      },
      where: (fields, { eq }) => eq(fields.user_id, ana.user_id),
    })

    await expect(
      consumeCode.execute({
        code,
        purpose: '__OTP_PURPOSE__',
        target: TARGET,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.__OTP_REFUSAL__)
  })

// turystack:if account_code
  databaseTest('refuses a code sent before the account moved to another contact', async () => {
    const code = await sentCode()

    await userRepository.updateById(ana.user_id, {
      ...mockUserContacts('ana.ribeiro@acme.test'),
    }, SYSTEM)

    await expect(
      consumeCode.execute({
        code,
        purpose: '__OTP_PURPOSE__',
        target: TARGET,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.__OTP_REFUSAL__)
  })

// turystack:end
  databaseTest('refuses a code of another person when the person is known', async () => {
    const code = await sentCode()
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

    await expect(
      consumeCode.execute({
        code,
        purpose: '__OTP_PURPOSE__',
        target: TARGET,
        user_id: bia.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.__OTP_REFUSAL__)

    const [otp] = await otpRepository.findMany(SYSTEM)

    expect(otp?.attempts).toBe(0)
  })

// turystack:if account_code
  databaseTest('refuses a code of another purpose', async () => {
    const code = await sentCode()

    await expect(
      consumeCode.execute({
        code,
        purpose: PROOF_PURPOSE,
        target: TARGET,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.verificationFailed)
  })
// turystack:end
  },
)
