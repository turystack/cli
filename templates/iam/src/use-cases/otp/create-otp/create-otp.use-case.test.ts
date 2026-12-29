import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { NotificationService } from '@turystack/nestjs-notifications'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { codeTopic } from '@/notifications/code.topic.js'
import {
  mockOtp,
  OTP_ISSUE_LIMITS,
  OtpCreated,
  type OtpPurpose,
} from '@/entities/otp/index.js'
import { CreateOtpUseCase } from '@/use-cases/otp/create-otp/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import type { Repository } from '@turystack/nestjs-database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { mockUserContacts, type User } from '@/entities/user/index.js'
// turystack:if !account_form
import { mockUserSocialIdentityProfile } from '@/entities/user-social-identity/index.js'
// turystack:end
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import type { CreateOtpInput } from '@/use-cases/otp/create-otp/create-otp.types.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const NOW = new Date('2026-09-07T09:41:00.000Z')

function requestCode(issued: Date[] = []) {
  const otpRepository = fakeRepository<'iam_otp'>({
    findMany: issued.map((createdAt) => ({
      created_at: createdAt,
    })),
    insert: mockOtp(),
  })
  const notificationService = {
    send: vi.fn().mockResolvedValue(undefined),
  }

  return {
    notificationService,
    otpRepository,
    requestCode: new CreateOtpUseCase(
      otpRepository,
      fixedClock(NOW),
      notificationService as unknown as NotificationService,
      publisherService,
    ),
  }
}

// turystack:if email_proof
const TARGET = 'ana@acme.test'
const CHANNEL = 'email'
const DESTINATION = 'a•••@acme.test'
const RECIPIENT = {
  email: TARGET,
}
// turystack:else
const TARGET = '+5511987654321'
const CHANNEL = 'whatsapp'
const DESTINATION = '•••• 4321'
const RECIPIENT = {
  phone: TARGET,
}
// turystack:end

const input: CreateOtpInput = {
  locale: 'pt-br',
  purpose: '__OTP_PURPOSE__',
  target: TARGET,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
} as const

describe('CreateOtpUseCase', () => {
  it('stores only the hash of the code, to the target, and sends the code there in the reader’s language', async () => {
    const { notificationService, otpRepository, requestCode: request } =
      requestCode()

    await expect(request.execute(input, SYSTEM)).resolves.toEqual({
      channel: CHANNEL,
      destination: DESTINATION,
      expires_at: new Date('2026-09-07T09:51:00.000Z'),
      resend_available_at: new Date('2026-09-07T09:42:00.000Z'),
    })

    const [row] = vi.mocked(otpRepository.insert).mock.calls[0] ?? []
    const [topic, sent] =
      vi.mocked(notificationService.send).mock.calls[0] ?? []

    expect(row).toMatchObject({
      attempts: 0,
      channel: CHANNEL,
      expires_at: new Date('2026-09-07T09:51:00.000Z'),
      purpose: '__OTP_PURPOSE__',
      target: TARGET,
    })
    expect(row?.code_hash).not.toContain(sent?.payload.code)
    expect(topic).toBe(codeTopic)
    expect(sent).toEqual({
      identifier: 'otp_00UTbTj2G02x1IssiKt1PhOS',
      payload: {
        code: expect.stringMatching(/^\d{6}$/u),
        purpose: '__OTP_PURPOSE__',
      },
      recipient_contacts: [
        {
          ...RECIPIENT,
          locale: 'pt-br',
        },
      ],
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      OtpCreated,
      expect.objectContaining({
        otp_id: 'otp_00UTbTj2G02x1IssiKt1PhOS',
      }),
    )
  })

  it('counts the codes of the same purpose sent to the same target inside the purpose’s window', async () => {
    const { otpRepository, requestCode: request } = requestCode()

    await request.execute(input, SYSTEM)

    expect(
      readQuery(vi.mocked(otpRepository.findMany).mock.calls[0]?.[0]).where,
    ).toEqual({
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
          gt: [
            'created_at',
            new Date(
              NOW.getTime() -
                OTP_ISSUE_LIMITS.__OTP_PURPOSE__.window_minutes * 60_000,
            ),
          ],
        },
      ],
    })
  })

  it('records a code for a target no account holds, answers the same, and sends and announces nothing', async () => {
    const { notificationService, otpRepository, requestCode: request } =
      requestCode()

    vi.mocked(publisherService.publish).mockClear()

    await expect(
      request.execute({
        purpose: '__OTP_PURPOSE__',
        target: TARGET,
        user_id: null,
      }, SYSTEM),
    ).resolves.toEqual({
      channel: CHANNEL,
      destination: DESTINATION,
      expires_at: new Date('2026-09-07T09:51:00.000Z'),
      resend_available_at: new Date('2026-09-07T09:42:00.000Z'),
    })
    expect(otpRepository.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        target: TARGET,
        user_id: null,
      }), SYSTEM,
    )
    expect(notificationService.send).not.toHaveBeenCalled()
    expect(publisherService.publish).not.toHaveBeenCalled()
  })

  it('refuses another code before the resend wait passes, storing and sending nothing', async () => {
    const { notificationService, otpRepository, requestCode: request } =
      requestCode([
        new Date('2026-09-07T09:40:30.000Z'),
      ])

    await expect(request.execute(input, SYSTEM)).rejects.toMatchObject({
      code: 'iam.otp_limit_exceeded',
      metadata: {
        retry_after: 30,
        retry_at: '2026-09-07T09:41:30.000Z',
      },
    })
    expect(otpRepository.insert).not.toHaveBeenCalled()
    expect(notificationService.send).not.toHaveBeenCalled()
  })
// turystack:if email_proof && phone_proof

  it('sends the code of a number there by WhatsApp', async () => {
    const { notificationService, otpRepository, requestCode: request } =
      requestCode()

    await expect(
      request.execute({
        ...input,
        target: '+5511987654321',
      }, SYSTEM),
    ).resolves.toMatchObject({
      channel: 'whatsapp',
      destination: '•••• 4321',
    })
    expect(vi.mocked(otpRepository.insert).mock.calls[0]?.[0]).toMatchObject({
      channel: 'whatsapp',
      target: '+5511987654321',
    })
    expect(
      vi.mocked(notificationService.send).mock.calls[0]?.[1].recipient_contacts,
    ).toEqual([
      {
        locale: 'pt-br',
        phone: '+5511987654321',
      },
    ])
  })
// turystack:end
// turystack:if contact_code

  it('sends a sign-up code to a contact no account holds', async () => {
    const { notificationService, requestCode: request } = requestCode()

    await request.execute({
      ...input,
      purpose: 'sign_up',
      user_id: null,
    }, SYSTEM)

    expect(notificationService.send).toHaveBeenCalledOnce()
  })
// turystack:end
})

describe(
  'CreateOtpUseCase, on the database',
  {
    meta: {
      committed: true,
    },
  },
  () => {
  const notificationService = {
    send: vi.fn(),
  }

  const ISSUE_LIMIT = OTP_ISSUE_LIMITS.__OTP_PURPOSE__.limit

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CreateUserUseCase,
      CreateOtpUseCase,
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
  let requestCode: CreateOtpUseCase
  let otpRepository: Repository<'iam_otp'>
  let ana: User


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    requestCode = database.get(CreateOtpUseCase)
    otpRepository = database.repository('iam_otp')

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

  // The codes already sent, each past the resend wait of the next.
  async function sent(
    count: number,
    purpose: OtpPurpose = '__OTP_PURPOSE__',
    target = TARGET,
    lastAt = new Date(ana.created_at.getTime() - 5 * 60_000),
  ) {
    for (let index = 0; index < count; index += 1) {
      await otpRepository.insert({
        attempts: 0,
        channel: CHANNEL,
        code_hash: 'salt:key',
        created_at: new Date(lastAt.getTime() - index * 120_000),
        expires_at: lastAt,
        purpose,
        target,
        user_id: ana.user_id,
      }, SYSTEM)
    }
  }

  function request(purpose: OtpPurpose = '__OTP_PURPOSE__', target = TARGET) {
    return requestCode.execute({
      locale: 'en',
      purpose,
      target,
      user_id: ana.user_id,
    }, SYSTEM)
  }

  databaseTest('refuses the code past the limit of its purpose for the target, storing and sending nothing more', async () => {
    await sent(ISSUE_LIMIT - 1)
    await request()
    await expect(request()).rejects.toThrow(iamExceptions.otpLimitExceeded)
    await expect(otpRepository.count(SYSTEM)).resolves.toBe(ISSUE_LIMIT)
    expect(notificationService.send).toHaveBeenCalledTimes(1)
  })

  databaseTest('refuses past the limit even with the resend wait over', async () => {
    await sent(ISSUE_LIMIT)
    await expect(request()).rejects.toThrow(iamExceptions.otpLimitExceeded)
    expect(notificationService.send).not.toHaveBeenCalled()
  })

  databaseTest('counts a request no account holds like any other', async () => {
    const ask = () =>
      requestCode.execute({
        purpose: '__OTP_PURPOSE__',
        target: 'nobody@acme.test',
        user_id: null,
      }, SYSTEM)

    await ask()
    await expect(ask()).rejects.toThrow(iamExceptions.otpLimitExceeded)
    await expect(otpRepository.count(SYSTEM)).resolves.toBe(1)
    expect(notificationService.send).not.toHaveBeenCalled()
  })

  databaseTest('issues one code when the first requests to a target arrive together', async () => {
    const asked = await Promise.allSettled([
      request(),
      request(),
      request(),
    ])

    expect(asked.filter((answer) => answer.status === 'fulfilled')).toHaveLength(1)
    await expect(otpRepository.count(SYSTEM)).resolves.toBe(1)
  })

// turystack:if account_code
  databaseTest('counts each purpose and each target apart', async () => {
    await sent(ISSUE_LIMIT)
    await request('__PROOF_PURPOSE__')
// turystack:else
  databaseTest('counts each target apart', async () => {
    await sent(ISSUE_LIMIT)
// turystack:end
    await request('__OTP_PURPOSE__', 'ana.ribeiro@acme.test')

// turystack:if account_code
    await expect(otpRepository.count(SYSTEM)).resolves.toBe(ISSUE_LIMIT + 2)
// turystack:else
    await expect(otpRepository.count(SYSTEM)).resolves.toBe(ISSUE_LIMIT + 1)
// turystack:end
  })

  databaseTest('leaves codes sent before the window out of the count', async () => {
    await sent(
      ISSUE_LIMIT,
      '__OTP_PURPOSE__',
      TARGET,
      new Date('2000-01-01T00:00:00.000Z'),
    )
    await request()

    await expect(otpRepository.count(SYSTEM)).resolves.toBe(ISSUE_LIMIT + 1)
  })
  },
)
